import { onMounted, type Ref } from 'vue'
import { useGestures, type DragResult } from '@/composables/ui'
import type { Arrangement } from './arrangement'
import type { Director } from './director'
import { swipeDirection } from './swipe'

type Travel = Pick<DragResult, 'dx' | 'dy'>

const TAP_SLOP = 4

export function useStageInput(
  stage: Readonly<Ref<HTMLElement | null>>,
  director: Director,
  arrangement: () => Arrangement
) {
  const gestures = useGestures()

  let pressed_id: string | null = null
  let target_id: string | null = null
  let strayed = false

  onMounted(() => {
    if (!stage.value) return

    gestures.register(stage.value, { onStart: start, onMove: move, onEnd: end, onCancel: drop })
  })

  function clearPress() {
    pressed_id = null
  }

  function press(id: string) {
    pressed_id = id
  }

  function findTarget() {
    return arrangement().find(({ id }) => id === target_id)
  }

  function start() {
    strayed = false
    target_id = pressed_id

    const target = findTarget()
    if (target?.onSwipe) director.pickUp(target.id)
  }

  function move({ dx, dy }: Travel) {
    strayed ||= Math.abs(dx) > TAP_SLOP || Math.abs(dy) > TAP_SLOP
    director.carry(dx, dy)
  }

  function drop() {
    const latest = arrangement()
    director.letGo(latest)
  }

  function end(travel: Travel) {
    move(travel)

    const target = findTarget()
    drop()

    if (!strayed) return target?.onTap?.()

    const direction = swipeDirection(travel.dx, travel.dy)
    if (direction) target?.onSwipe?.(direction)
  }

  return { clearPress, press }
}
