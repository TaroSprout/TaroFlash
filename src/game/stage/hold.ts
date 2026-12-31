import type { DragResult } from '@/composables/ui'
import type { Arrangement, RestingObject, StageObject } from './arrangement'
import type { Director } from './director'
import { useTrackInput } from './track-input'

export type Travel = Pick<DragResult, 'x' | 'dx' | 'dy'>

export type Hold = {
  isOn: (object: StageObject) => boolean
  carry: (object: StageObject, travel: Travel) => void
  letGo: (object?: StageObject) => void
  giveBack: (object?: StageObject) => void
}

type Grab = { x: number; on_cloth: boolean }

export function useHold(director: Director, arrangement: () => Arrangement) {
  const track_input = useTrackInput(arrangement)

  let held: Hold | null = null

  function take(object: StageObject | undefined, grab: Grab) {
    held = object ? holdOf(object, grab) : null
  }

  function holdOf(object: StageObject, { x, on_cloth }: Grab): Hold | null {
    if (!object.ride) return object.onSwipe ? holdObject(object, director) : null
    if (on_cloth) return track_input.holdBeside(object.ride, x)

    return track_input.hold(object.ride, x)
  }

  function carry(object: StageObject | undefined, travel: Travel) {
    if (object) held?.carry(object, travel)
  }

  function letGo(object?: StageObject) {
    held?.letGo(object)
    held = null
  }

  function giveBack(object?: StageObject) {
    held?.giveBack(object)
    held = null
  }

  function check(object?: StageObject) {
    if (!object || !held?.isOn(object)) giveBack(object)
  }

  function scroll(event: WheelEvent) {
    if (!held) track_input.scroll(event)
  }

  return { take, carry, letGo, giveBack, check, scroll }
}

function holdObject(object: RestingObject, director: Director): Hold {
  director.pickUp(object)

  function release(latest?: StageObject) {
    if (latest) director.letGo(latest)
  }

  return {
    isOn: ({ ride, onSwipe }) => !ride && Boolean(onSwipe),
    carry: ({ id }, { dx, dy }) => director.carry(id, dx, dy),
    letGo: release,
    giveBack: release
  }
}
