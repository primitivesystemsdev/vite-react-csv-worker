// Run with node check.mjs. Only the temporary directory gets a queue or CSV.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Each call runs this fixed module in a new process. Request never opens a socket.
const request = `
  import { GET, POST } from './report+api.mjs'
  const method = process.argv[2]
  const headers = method === 'POST' ? { 'x-save-export': 'november' } : {}
  const req = new Request('http://127.0.0.1:4173/api/november', { method, headers })
  if (method === 'POST') {
    const reply = await POST(req)
    await reply.body.cancel()
    console.log(reply.status)
  } else {
    const reply = await GET(req)
    console.log(JSON.stringify([reply.status, await reply.json()]))
  }
`

function run(cwd, args, input) {
  const stdout = execFileSync(process.execPath, args, {
    cwd, input, env: { NODE_ENV: 'development', LOCAL_EXPORT: '1' },
    timeout: 30_000, maxBuffer: 8192, stdio: 'pipe',
  })
  return JSON.parse(stdout)
}

const root = mkdtempSync(join(tmpdir(), 'vite-november-'))
try {
  const queue = join(root, 'first-export')
  mkdirSync(queue, { mode: 0o700 })
  // Copy just these sources, even if the app has already saved a report.
  assert.ok(lstatSync(join(import.meta.dirname, 'first-export')).isDirectory())
  for (const file of [
    'report+api.mjs', 'finish-november.mjs',
    'first-export/worker.mjs', 'first-export/save-csv.mjs',
  ]) {
    const source = join(import.meta.dirname, file)
    assert.ok(lstatSync(source).isFile(), 'Expected a regular file for ' + file)
    copyFileSync(source, join(root, file))
  }

  const call = method => run(root, ['--input-type=module', '-', method], request)
  assert.deepEqual(call('GET'), [200, { status: 'empty' }])
  assert.equal(call('POST'), 202) // Drop the body. The saving process has exited.
  assert.deepEqual(call('GET'), [202, { status: 'pending' }])

  const id = 'november'
  const month = '2026-11'
  const file = 'november.csv'
  const receipt = {
    id, month, rows: 100_000, bytes: 2_377_880,
    sha256: '0521686ea4ff8ff6890666933705c377ba11b5cbc4a9bc39f91a015d6b43b10e',
  }
  assert.deepEqual(run(root, ['finish-november.mjs']), { ...receipt, status: 'succeeded' })
  assert.deepEqual(call('GET'), [200, { status: 'succeeded', rows: receipt.rows }])
  assert.deepEqual(run(queue, ['worker.mjs', 'summary']), { pending: 0, completed: 1 })

  const save = (...flags) => run(queue, ['save-csv.mjs', ...flags, id, month, file])
  assert.deepEqual(save(), { ...receipt, file, status: 'saved' })
  assert.deepEqual(save('--check'), { ...receipt, file, status: 'verified' })
} finally {
  rmSync(root, { recursive: true, force: true })
}

console.log('November survived a restart. Verified 100,000 rows and 2,377,880 bytes.')
console.log('Removed the temporary queue and CSV.')
