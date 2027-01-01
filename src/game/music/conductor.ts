import type { Random } from '@/utils/shuffle'
import { between, pickByOdds } from './chance'
import type { Note, Step } from './note'
import type { Passage } from './passage'
import { playQuiet } from './quiet'
import { SCENES, type MusicScene } from './scenes'
import { playPassage } from './spell'
import { createTimeline } from './timeline'

export function createConductor(passages: readonly Passage[], random: Random) {
  const timeline = createTimeline<Note>()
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
    const steps = playScene(scene)
    timeline.begin(steps, at)
  }

  return { begin, notesDue: timeline.due }
}
