type Sample = { position: number; time: number }

const RECENT_MS = 100
const MS_PER_SECOND = 1000

export function recentSpeed() {
  let samples: Sample[] = []

  function restart() {
    samples = []
  }

  function note(position: number) {
    const time = Date.now()

    samples = [...recentAt(time), { position, time }]
  }

  function read(): number {
    const now = Date.now()
    const recent = recentAt(now)
    const first = recent.at(0)
    const last = recent.at(-1)

    if (!first || !last || first.time === now) return 0

    return ((last.position - first.position) / (now - first.time)) * MS_PER_SECOND
  }

  function recentAt(now: number): Sample[] {
    return samples.filter(({ time }) => now - time <= RECENT_MS)
  }

  return { restart, note, read }
}
