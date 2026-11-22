export type Counts = Record<string, number>

export function toCounts(text: string): Counts {
  const parsed = JSON.parse(text) as unknown
  if (Array.isArray(parsed)) return Object.fromEntries(parsed.map((file: string) => [file, 1]))
  return parsed as Counts
}

export function growth(path: string, base: Counts, current: Counts): string[] {
  return Object.entries(current)
    .filter(([file, count]) => count > (base[file] ?? 0))
    .map(([file, count]) => `${path}: ${file} allows ${count}, base allowed ${base[file] ?? 0}`)
}
