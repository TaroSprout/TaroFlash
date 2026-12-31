import { onMounted, type Ref } from 'vue'
import { useGestures, type DragResult } from '@/composables/ui'
import type { Arrangement, Drag, StageObject } from './arrangement'
import type { Director } from './director'
import { usePress } from './press'
import { swipeDirection, type SwipeDirection } from './swipe'

type Travel = Pick<DragResult, 'dx' | 'dy'>

const TAP_SLOP = 10

function lockTravel({ dx, dy }: Travel, drag?: Drag): Travel {
  return { dx, dy: drag?.axis === 'x' ? 0 : dy }
}

export function useStageInput(
  stage: Readonly<Ref<HTMLElement | null>>,
  director: Director,
  arrangement: () => Arrangement
) {
  const gestures = useGestures()
  const pressed = usePress(arrangement)

  let strayed = false
  let aim: SwipeDirection | null = null

  onMounted(() => {
    if (!stage.value) return

    gestures.register(stage.value, { onStart: start, onMove: move, onEnd: end, onCancel: drop })
  })

  function start() {
    strayed = false
    aim = null

    const target = pressed.take()
    if (target?.onSwipe) director.pickUp(target)
  }

  function follow(travel: Travel, target?: StageObject) {
    strayed ||= Math.abs(travel.dx) >= TAP_SLOP || Math.abs(travel.dy) >= TAP_SLOP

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
    if (!pressed.target()?.onSwipe) drop()
  }

  function drop() {
    const latest = arrangement()
    director.letGo(latest)
  }

  function end(travel: Travel) {
    const target = pressed.target()
    const direction = follow(travel, target)
    drop()

    if (!strayed) return target?.onTap?.()

    if (direction) target?.onSwipe?.(direction)
  }

  return { clearPress: pressed.clear, press: pressed.press, checkHold }
}
