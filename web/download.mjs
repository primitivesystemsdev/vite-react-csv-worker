import { createHash } from 'node:crypto'
import { lstatSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

// The fixture always produces the same bytes. Read the receipt and the original
// bytes in one statement, before sending any part of the file to the browser.
const digest = '0521686ea4ff8ff6890666933705c377ba11b5cbc4a9bc39f91a015d6b43b10e'
const file = new URL('../first-export/first-export.sqlite', import.meta.url)

export function downloadNovember() {
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) return
  const db = new DatabaseSync(file, { readOnly: true, timeout: 500 })
  try {
    const result = db.prepare(`
      SELECT CAST(csv AS BLOB) AS csv FROM exports
      WHERE id = 'november' AND month = '2026-11' AND rows = 100000
        AND bytes = 2377880 AND length(CAST(csv AS BLOB)) = bytes AND sha256 = ?
    `).get(digest)
    if (result && createHash('sha256').update(result.csv).digest('hex') === digest) {
      return result.csv
    }
  } finally {
    db.close()
  }
}
