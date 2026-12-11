export function unitOf(value: number): number {
  const floored = Math.max(0, value)

  return Math.min(1, floored)
}
