import { localPoint } from '@/layout-context'
import { useMotionStore } from '@/stores/motion'
import { tiltCard, untiltCard } from '@/utils/animations/card-tilt'

export function useCardTilt() {
  const motion = useMotionStore()

  let tilted: HTMLElement | undefined

  function point(frame: HTMLElement, tilt: HTMLElement, event: PointerEvent) {
    if (motion.quiet) return

    if (tilted !== tilt) rest()

    const { x, y } = localPoint(frame, event)

    tilted = tilt
    tiltCard(tilt, x, y)
  }

  function lift(event: PointerEvent) {
    if (event.pointerType === 'touch') rest()
  }

  function rest() {
    if (!tilted) return

    untiltCard(tilted)
    tilted = undefined
  }

  return { point, lift, rest }
}
