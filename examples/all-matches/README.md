# Export every match from a paginated table

The page shows 25 November totals of at least 975 cents. The download should contain all 2,207 matches, even if someone changes the filter while the worker runs.

Try it from the starter root with Node 24.24+ on 24.x or 26.15.1+ on 26.x.

```sh
node examples/all-matches/check.mjs
```

[The check](check.mjs) builds the starter's synthetic rows in memory, saves the filter as JSON, changes the visible table state and runs the export in a separate Node process. It compares the first page and verifies every CSV byte. It needs no install, account or running app and never opens the queue.

## Reuse a TanStack Table v8 filter

Use a numeric `total_cents` column with [`inNumberRange`](https://github.com/TanStack/table/blob/v8.21.3/packages/table-core/src/filterFns.ts#L90-L122). In a React app that already uses `@tanstack/react-table` 8.21.3, copy [range.mjs](range.mjs) beside this hook. Only the current page reaches the browser. `page.rowCount` is the count after filtering, before pagination.

```js
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { matchTotal } from './range.mjs'

const columns = [{ accessorKey: 'total_cents', filterFn: 'inNumberRange' }]

export function useTotals(page, columnFilters, pagination, setFilters, setPagination) {
  const table = useReactTable({
    columns, data: page.rows, rowCount: page.rowCount,
    state: { columnFilters, pagination },
    onColumnFiltersChange: setFilters, onPaginationChange: setPagination,
    manualFiltering: true, manualPagination: true, getCoreRowModel: getCoreRowModel(),
    enableSorting: false, enableGlobalFilter: false, enableRowSelection: false,
  })

  function capture() {
    const filters = table.getState().columnFilters
    matchTotal(filters) // Reject invalid values before JSON turns NaN into null.
    return JSON.stringify(filters)
  }
  return { table, capture }
}
```

Pass React state setters or callbacks that accept updater functions. Reset `pageIndex` to zero when filters change and disable export until the matching page arrives. On click, call `const saved = capture()` before the first await. Show a validation error if it throws. Send the saved string to your own authenticated export action. For a minimum of 975 cents it can be `[{"id":"total_cents","value":[975,null]}]`. The starter's November route has no filter parameter.

- On the server, parse and validate the filters again. Derive the owner from the session. Use `const matches = matchTotal(JSON.parse(saved))` on the authorized set before counting and slicing the page. Keep a stable row order.
- Save the owner, dataset version and filters with the export ID. Reject reuse with different inputs. Leave pagination out of the job.
- Recheck access before running the job and serving the result. For the synthetic file, `selectNovember(sourceBuffer, JSON.parse(saved))` from [export.mjs](export.mjs) returns `{ rows, csv }`.

This example accepts `[]` for all rows or one inclusive range of nonnegative whole cents. Pass safe integers or digit strings. Leave an end open with `null` or an empty string. Reversed bounds swap. Other columns, extra filters and malformed amounts fail. Keep global filters, row selection and custom sorting disabled.

## Filter a verified download

If you already have the starter's [November CSV](../../README.md#verify-the-file), use its actual path below. Choose a fresh output name in a private folder. The shell refuses to replace an existing regular file.

```sh
(
  umask 077
  set -C
  node examples/all-matches/export.mjs '[{"id":"total_cents","value":[975,null]}]' \
    < "$HOME/Downloads/november.csv" > "$HOME/Downloads/november-matches.csv"
)
```

On success, expect 2,207 rows plus the header. The file is 52,755 bytes with SHA-256 `9b73e3a18648060677dbbd786a5411d59d1530dc130e60ed4c0d209b925b47a3`. A failed command can leave an empty or incomplete output. Keep the original file.

This is a local calculation, separate from the starter's queue and download route. It accepts only the exact 2,377,880-byte synthetic file, verified by SHA-256 before splitting rows. For production, push the same predicate into the authorized database query and stream through a CSV writer.
