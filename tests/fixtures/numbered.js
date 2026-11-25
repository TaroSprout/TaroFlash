export function numbered(count, first, make) {
  return Array.from({ length: count }, (_, n) => make(first + n))
}
