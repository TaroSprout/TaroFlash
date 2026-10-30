/** Format a seconds count as a clock label — `M:SS` under an hour, `H:MM:SS` at or past it. */
export function formatDuration(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60

  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`

  return `${m}:${s.toString().padStart(2, '0')}`
}
