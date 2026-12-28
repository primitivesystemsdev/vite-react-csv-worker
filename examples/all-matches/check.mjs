import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { buildCsv } from '../../first-export/worker.mjs'
import { matchTotal, selectNovember } from './export.mjs'

const range = (min, max) => [{ id: 'total_cents', value: [min, max] }]
const source = Buffer.from(buildCsv('2026-11'))
const state = { columnFilters: range('975', undefined), pagination: { pageIndex: 0, pageSize: 25 } }
const saved = JSON.stringify(state.columnFilters)
const matches = matchTotal(state.columnFilters)
const records = source.toString().trimEnd().split('\n').slice(1)
const filtered = records.filter(row => matches(Number(row.split(',')[3])))
const { pageSize, pageIndex } = state.pagination
const page = filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)

// The user changes the grid after asking for the export.
state.columnFilters[0].value[0] = 996
state.pagination.pageIndex = 1
const csv = execFileSync(process.execPath, ['export.mjs', saved], {
  cwd: import.meta.dirname, input: source, encoding: 'utf8', timeout: 10_000,
})
const [header, ...all] = csv.trimEnd().split('\n')
assert.equal(header, 'account,month,row,total_cents')
assert.equal(page.length, 25)
assert.deepEqual(all.slice(0, 25), page)
assert.equal(all.length, 2207)
assert.deepEqual(all, filtered)
assert.equal(createHash('sha256').update(csv).digest('hex'),
  '9b73e3a18648060677dbbd786a5411d59d1530dc130e60ed4c0d209b925b47a3')

assert.equal(selectNovember(source, []).csv, source.toString())
assert.deepEqual(selectNovember(source, range(997, null)), { rows: 0, csv: header + '\n' })
assert.equal(matchTotal(range(0, 0))(0), true)
assert.equal(matchTotal(range('', '0'))(1), false)
assert.equal(matchTotal(range(990, 980))(980), true)
assert.equal(matchTotal(range(990, 980))(990), true)
assert.throws(() => matchTotal(range('975x', null)), /whole/)
assert.throws(() => matchTotal([{ id: 'row', value: [1, 2] }]), /total_cents/)
assert.throws(() => matchTotal([...range(0, 10), ...range(4, 5)]), /total_cents/)
assert.throws(() => selectNovember(Buffer.from(page.join('\n')), []), /complete/)
source[0] ^= 1
assert.throws(() => selectNovember(source, []), /complete/)
console.log('25 rows on the page. Verified all 2,207 matches in the CSV.')
