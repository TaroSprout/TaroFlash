import { onMounted, type Ref } from 'vue'
import { useGestures, type DragResult } from '@/composables/ui'
import type { Arrangement, Drag, StageObject } from './arrangement'
import type { Director } from './director'
import { usePress } from './press'
import { swipeDirection, type SwipeDirection } from './swipe'
import { useTrackInput } from './track-input'

type Travel = Pick<DragResult, 'x' | 'dx' | 'dy'>

const TAP_SLOP = 10

function lockTravel({ dx, dy }: Travel, drag?: Drag) {
  return { dx, dy: drag?.axis === 'x' ? 0 : dy }
}

export function useStageInput(
  stage: Readonly<Ref<HTMLElement | null>>,
  director: Director,
  arrangement: () => Arrangement
) {
  const gestures = useGestures()
  const pressed = usePress(arrangement)
  const track_input = useTrackInput(arrangement)

  let strayed = false
  let aim: SwipeDirection | null = null

  onMounted(() => {
    if (!stage.value) return

    gestures.register(stage.value, { onStart: start, onMove: move, onEnd: end, onCancel: drop })
  })

  function start({ x }: Pick<Travel, 'x'>) {
    strayed = false
    aim = null

    const target = pressed.take()
    if (target?.ride && pressed.isOnCloth()) track_input.pickUpBeside(target.ride, x)
    else if (target?.ride) track_input.pickUp(target.ride, x)
    else if (target?.onSwipe) director.pickUp(target)
  }

  function follow(travel: Travel, target?: StageObject) {
    strayed ||= Math.abs(travel.dx) >= TAP_SLOP || Math.abs(travel.dy) >= TAP_SLOP

    if (target?.ride) track_input.carry(target.ride, travel.x)

    const { dx, dy } = lockTravel(travel, target?.drag)
    director.carry(dx, dy)

    return swipeDirection(dx, dy)
  }

  function move(travel: Travel) {
    const target = pressed.target()
    const direction = follow(travel, target)

    if (direction === aim) return

    aim = direction
    target?.onAim?.()
  }

  function checkHold() {
    const target = pressed.target()

    if (!target?.ride && !target?.onSwipe) drop()
  }

  function drop() {
    track_input.giveBack()

    const latest = arrangement()
    director.letGo(latest)
  }

  function end(travel: Travel) {
    const target = pressed.target()
    const direction = follow(travel, target)

    if (strayed) track_input.letGo()
    drop()

    if (!strayed) return pressed.isOnCloth() ? undefined : target?.onTap?.()

    if (direction) target?.onSwipe?.(direction)
  }

  const { clear: clearPress, press, pressCloth } = pressed
  const { scroll } = track_input

  return { clearPress, press, pressCloth, checkHold, scroll }
}
