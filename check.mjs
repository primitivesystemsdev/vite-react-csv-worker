// Run with node check.mjs. Only the temporary directory gets a queue or CSV.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

// Each call runs this fixed module in a new process. Request never opens a socket.
const request = `
  import { GET, POST } from './report+api.mjs'
  const method = process.argv[2]
  const headers = method === 'POST' ? { 'x-save-export': 'november' } : {}
  const req = new Request('http://127.0.0.1:4173/api/november', { method, headers })
  if (method === 'POST') {
    // Refresh immediately, before the separate save process has replied.
    const saving = POST(req)
    const checking = GET(new Request(req.url))
    const reply = await saving
    await reply.body.cancel()
    const receipt = await checking
    console.log(JSON.stringify([reply.status, receipt.status, await receipt.json()]))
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
  mkdirSync(join(root, 'web'), { mode: 0o700 })
  // Copy just these sources, even if the app has already saved a report.
  assert.ok(lstatSync(join(import.meta.dirname, 'first-export')).isDirectory())
  for (const file of [
    'report+api.mjs', 'finish-november.mjs', 'web/download.mjs',
    'first-export/worker.mjs', 'first-export/save-csv.mjs',
  ]) {
    const source = join(import.meta.dirname, file)
    assert.ok(lstatSync(source).isFile(), 'Expected a regular file for ' + file)
    copyFileSync(source, join(root, file))
  }

  const call = method => run(root, ['--input-type=module', '-', method], request)
  const { downloadNovember } = await import(pathToFileURL(join(root, 'web/download.mjs')))
  assert.equal(downloadNovember(), undefined)
  assert.deepEqual(call('GET'), [200, { status: 'empty' }])
  assert.deepEqual(call('POST'), [202, 202, { status: 'pending' }])
  assert.deepEqual(call('GET'), [202, { status: 'pending' }])
  assert.equal(downloadNovember(), undefined)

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
  const csv = downloadNovember()
  assert.equal(csv.byteLength, receipt.bytes)
  assert.equal(createHash('sha256').update(csv).digest('hex'), receipt.sha256)

  // Damage a single byte in the temporary queue without changing the receipt.
  const db = new DatabaseSync(join(queue, 'first-export.sqlite'))
  try {
    db.exec("UPDATE exports SET csv = 'X' || substr(csv, 2) WHERE id = 'november'")
    assert.equal(downloadNovember(), undefined)
    assert.deepEqual(call('GET'), [503, { status: 'unknown' }])

    // A renamed column keeps both counts and can have its own valid receipt.
    const renamed = Buffer.from(csv).toString().replace(/^account,/, 'user_id,')
    assert.equal(Buffer.byteLength(renamed), receipt.bytes)
    const digest = createHash('sha256').update(renamed).digest('hex')
    assert.notEqual(digest, receipt.sha256)
    db.prepare("UPDATE exports SET csv = ?, sha256 = ? WHERE id = 'november'").run(renamed, digest)
  } finally {
    db.close()
  }
  assert.equal(downloadNovember(), undefined)
  assert.deepEqual(call('GET'), [503, { status: 'unknown' }])
} finally {
  rmSync(root, { recursive: true, force: true })
}

console.log('November survived a restart. Verified 100,000 rows and 2,377,880 bytes.')
console.log('Removed the temporary queue and CSV.')
