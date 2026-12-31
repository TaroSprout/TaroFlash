import { onMounted, type Ref } from 'vue'
import { useGestures } from '@/composables/ui'
import type { Drag, StageObject } from './arrangement'
import type { Director } from './director'
import { useHold, type OnStage, type Travel } from './hold'
import { usePress } from './press'
import { swipeDirection, type SwipeDirection } from './swipe'

const TAP_SLOP = 10

function lockTravel({ x, dx, dy }: Travel, drag?: Drag): Travel {
  return { x, dx, dy: drag?.axis === 'x' ? 0 : dy }
}

export function useStageInput(
  stage: Readonly<Ref<HTMLElement | null>>,
  director: Director,
  on_stage: OnStage
) {
  const gestures = useGestures()
  const pressed = usePress(on_stage.arrangement)
  const hold = useHold(director, on_stage)

  let strayed = false
  let aim: SwipeDirection | null = null

  onMounted(() => {
    if (!stage.value) return

    gestures.register(stage.value, {
      onStart: start,
      onMove: move,
      onEnd: end,
      onCancel: hold.giveBack
    })
  })

  function start({ x }: Pick<Travel, 'x'>) {
    strayed = false
    aim = null

    const press = pressed.take()

    hold.take(press, x)
  }

  function follow(travel: Travel, target?: StageObject) {
    strayed ||= Math.abs(travel.dx) >= TAP_SLOP || Math.abs(travel.dy) >= TAP_SLOP

    const locked = lockTravel(travel, target?.drag)
    hold.carry(locked)

    return swipeDirection(locked.dx, locked.dy)
  }

  function move(travel: Travel) {
    const target = pressed.target()
    const direction = follow(travel, target)

    if (direction === aim) return

    aim = direction
    target?.onAim?.()
  }

  function end(travel: Travel) {
    const target = pressed.target()
    const direction = follow(travel, target)

    if (strayed) hold.letGo()
    else hold.giveBack()

    if (!strayed) return target?.onTap?.()

    if (direction) target?.onSwipe?.(direction)
  }

  const { clear: clearPress, press, pressCloth } = pressed

  return { clearPress, press, pressCloth, checkHold: hold.check, scroll: hold.scroll }
}
