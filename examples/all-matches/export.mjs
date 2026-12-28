// The page query and the worker use the same predicate. Only the page query
// should apply pageIndex and pageSize, after filtering.
import { createHash } from 'node:crypto'
import { matchTotal } from './range.mjs'
export { matchTotal }

const bytes = 2_377_880
const sha256 = '0521686ea4ff8ff6890666933705c377ba11b5cbc4a9bc39f91a015d6b43b10e'

export function selectNovember(source, columnFilters) {
  const matches = matchTotal(columnFilters)
  if (!Buffer.isBuffer(source) || source.length !== bytes ||
      createHash('sha256').update(source).digest('hex') !== sha256) {
    throw Error('Expected the complete November CSV. Check the original file.')
  }

  // Only this exact synthetic file has the simple, unquoted layout below.
  const [header, ...lines] = source.toString().slice(0, -1).split('\n')
  const selected = lines.filter(line => matches(Number(line.slice(line.lastIndexOf(',') + 1))))
  return { rows: selected.length, csv: [header, ...selected].join('\n') + '\n' }
}

if (import.meta.main) {
  try {
    if (process.argv.length !== 3 || process.stdin.isTTY) {
      throw Error('Pass columnFilters as JSON and pipe the complete November CSV to stdin.')
    }
    const filters = JSON.parse(process.argv[2])
    const chunks = []
    let size = 0
    for await (const chunk of process.stdin) {
      size += chunk.length
      if (size > bytes) throw Error('Input exceeds the November CSV size.')
      chunks.push(chunk)
    }
    process.stdout.write(selectNovember(Buffer.concat(chunks), filters).csv)
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid columnFilters JSON.' : error.message)
    process.exitCode = 1
  }
}
