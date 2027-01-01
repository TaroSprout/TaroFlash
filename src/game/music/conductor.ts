import type { Random } from '@/utils/shuffle'
import { between, pickByOdds } from './chance'
import type { Note, Step } from './note'
import type { Passage } from './passage'
import { playQuiet } from './quiet'
import { SCENES, type MusicScene } from './scenes'
import { playPassage } from './spell'

const LOOKAHEAD = 1.3

export function createConductor(passages: readonly Passage[], random: Random) {
  let steps: Iterator<Step> = [][Symbol.iterator]()
  let next_at = 0
  let last: Passage | undefined

  function* playScene(scene: MusicScene): Generator<Step> {
    const { spell, tune_chance, quiet } = SCENES[scene]

    while (true) {
      const spell_length = between(spell, random)

      for (let left = Math.round(spell_length); left > 0; left--) {
        last = passageAfter(last, scene)
        yield* playPassage(last, tune_chance, random)
      }
      yield* playQuiet(quiet, random)
    }
  }

  function passageAfter(previous: Passage | undefined, scene: MusicScene): Passage {
    const others = passages.filter((passage) => passage !== previous)

    return pickByOdds(others, ({ odds }) => odds[scene], random)
  }

  function begin(scene: MusicScene, at: number) {
    steps = playScene(scene)
    next_at = at
  }

  function notesDue(now: number): Note[] {
    const due: Note[] = []
    next_at = Math.max(next_at, now)

    for (let step = nextStep(now); step; step = nextStep(now)) {
      const { notes, lasts } = step
      for (const note of notes) due.push({ ...note, at: next_at + note.at })
      next_at += lasts
    }

    return due
  }

  function nextStep(now: number): Step | undefined {
    return next_at < now + LOOKAHEAD ? steps.next().value : undefined
  }

  return { begin, notesDue }
}
