import type { Step } from './note'

export const TICK_MS = 200

const LOOKAHEAD = 1.3

export function createTimeline<Sound extends { at: number }>() {
  let steps: Iterator<Step<Sound>> = [][Symbol.iterator]()
  let next_at = 0

  function begin(new_steps: Iterator<Step<Sound>>, at: number) {
    steps = new_steps
    next_at = at
  }

  function due(now: number): Sound[] {
    const sounds: Sound[] = []
    next_at = Math.max(next_at, now)

    for (let step = nextStep(now); step; step = nextStep(now)) {
      const { notes, lasts } = step
      for (const note of notes) sounds.push({ ...note, at: next_at + note.at })
      next_at += lasts
    }

    return sounds
  }

  function nextStep(now: number): Step<Sound> | undefined {
    return next_at < now + LOOKAHEAD ? steps.next().value : undefined
  }

  return { begin, due }
}
