function endpoint(value, open) {
  if (value == null || value === '') return open
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value)
  if (!Number.isSafeInteger(value) || value < 0) throw Error('Use whole, nonnegative cents.')
  return value
}

export function matchTotal(columnFilters) {
  if (Array.isArray(columnFilters) && columnFilters.length === 0) return () => true
  const filter = columnFilters?.[0]
  if (!Array.isArray(columnFilters) || columnFilters.length !== 1 ||
      filter?.id !== 'total_cents' || !Array.isArray(filter.value) || filter.value.length !== 2) {
    throw Error('Expected one total_cents range or an empty filter list.')
  }
  const low = endpoint(filter.value[0], -Infinity)
  const high = endpoint(filter.value[1], Infinity)
  const [min, max] = low > high ? [high, low] : [low, high]
  return cents => cents >= min && cents <= max
}
