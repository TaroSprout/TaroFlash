export function pluck(items, key) {
  return items.map((item) => item[key])
}

export function buildList(length, make) {
  return Array.from({ length }, (_, i) => make(i + 1))
}
