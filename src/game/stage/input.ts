import { onMounted, type Ref } from 'vue'
import { useGestures } from '@/composables/ui'
import type { Arrangement, Drag, StageObject } from './arrangement'
import type { Director } from './director'
import { useHold, type Travel } from './hold'
import { usePress } from './press'
import { swipeDirection, type SwipeDirection } from './swipe'

const TAP_SLOP = 10

function lockTravel({ x, dx, dy }: Travel, drag?: Drag): Travel {
  return { x, dx, dy: drag?.axis === 'x' ? 0 : dy }
}

export function useStageInput(
  stage: Readonly<Ref<HTMLElement | null>>,
  director: Director,
  arrangement: () => Arrangement
) {
  const gestures = useGestures()
  const pressed = usePress(arrangement)
  const hold = useHold(director, arrangement)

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
    const on_cloth = pressed.isOnCloth()

    hold.take(target, { x, on_cloth })
  }

  function follow(travel: Travel, target?: StageObject) {
    strayed ||= Math.abs(travel.dx) >= TAP_SLOP || Math.abs(travel.dy) >= TAP_SLOP

    const locked = lockTravel(travel, target?.drag)
    hold.carry(target, locked)

    return swipeDirection(locked.dx, locked.dy)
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

    hold.check(target)
  }

  function drop() {
    const target = pressed.target()

    hold.giveBack(target)
  }

  function end(travel: Travel) {
    const target = pressed.target()
    const direction = follow(travel, target)

    if (strayed) hold.letGo(target)
    else hold.giveBack(target)

    if (!strayed) return pressed.isOnCloth() ? undefined : target?.onTap?.()

    if (direction) target?.onSwipe?.(direction)
  }

  const { clear: clearPress, press, pressCloth } = pressed

  return { clearPress, press, pressCloth, checkHold, scroll: hold.scroll }
}
