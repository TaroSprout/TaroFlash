import type { Random } from '@/utils/shuffle'
import { between, pickByOdds } from './chance'
import { MOODS, type Mood } from './moods'
import type { Note, Step } from './note'
import type { Passage } from './passage'
import { playQuiet } from './quiet'
import { playPassage } from './spell'
import { createTimeline } from './timeline'

export function createConductor(passages: readonly Passage[], random: Random) {
  const timeline = createTimeline<Note>()
  let last: Passage | undefined

  function* playMood(mood: Mood): Generator<Step> {
    const { spell, tune_chance, quiet } = MOODS[mood]

    while (true) {
      const spell_length = between(spell, random)

      for (let left = Math.round(spell_length); left > 0; left--) {
        last = passageAfter(last, mood)
        yield* playPassage(last, tune_chance, random)
      }
      yield* playQuiet(quiet, random)
    }
  }

  function passageAfter(previous: Passage | undefined, mood: Mood): Passage {
    const others = passages.filter((passage) => passage !== previous)

    return pickByOdds(others, ({ odds }) => odds[mood], random)
  }

  function begin(mood: Mood, at: number) {
    const steps = playMood(mood)
    timeline.begin(steps, at)
  }

  return { begin, notesDue: timeline.due }
}
