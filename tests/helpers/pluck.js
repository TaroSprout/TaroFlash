export function pluck(items, key) {
  return items.map((item) => item[key])
}

export function buildList(length, make, first = 1) {
  return Array.from({ length }, (_, i) => make(first + i))
}
