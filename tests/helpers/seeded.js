export function seeded(seed) {
  let state = seed

  return () => (state = (state * 16807) % 2147483647) / 2147483647
}
