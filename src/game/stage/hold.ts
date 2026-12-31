import type { DragResult } from '@/composables/ui'
import {
  objectWith,
  type Arrangement,
  type RestingObject,
  type Row,
  type StageObject
} from './arrangement'
import type { Director } from './director'
import type { Press } from './press'
import { useTrackInput } from './track-input'

export type Travel = Pick<DragResult, 'x' | 'dx' | 'dy'>

export type Hold = {
  isOn: () => boolean
  carry: (travel: Travel) => void
  letGo: () => void
  giveBack: () => void
}

export type OnStage = { arrangement: () => Arrangement; row: () => Row | null }

export function useHold(director: Director, { arrangement, row }: OnStage) {
  const track_input = useTrackInput(row)

  let held: Hold | null = null

  function take(press: Press | null, x: number) {
    held = press && holdOf(press, x)
  }

  function holdOf(press: Press, x: number): Hold | null {
    if (press.kind === 'cloth') return track_input.holdCloth(x)

    const { id } = press
    const object = latest()

    function latest(): StageObject | undefined {
      const objects = arrangement()

      return objectWith(objects, id)
    }

    if (!object) return null
    if (object.ride) return track_input.holdBox(() => latest()?.ride, x)
    if (object.onSwipe) return holdResting(object, latest, director)

    return track_input.holdCloth(x)
  }

  function carry(travel: Travel) {
    held?.carry(travel)
  }

  function letGo() {
    held?.letGo()
    held = null
  }

  function giveBack() {
    held?.giveBack()
    held = null
  }

  function check() {
    if (!held?.isOn()) giveBack()
  }

  function scroll(event: WheelEvent) {
    if (!held) track_input.scroll(event)
  }

  return { take, carry, letGo, giveBack, check, scroll }
}

function holdResting(
  object: RestingObject,
  latest: () => StageObject | undefined,
  director: Director
): Hold {
  director.pickUp(object)

  function isOn(): boolean {
    const now = latest()

    return !now?.ride && Boolean(now?.onSwipe)
  }

  function release() {
    const now = latest()

    if (now) director.letGo(now)
  }

  return {
    isOn,
    carry: ({ dx, dy }) => director.carry(object.id, dx, dy),
    letGo: release,
    giveBack: release
  }
}
