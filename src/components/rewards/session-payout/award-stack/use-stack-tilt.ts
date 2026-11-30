import type { ComputedRef, ShallowRef } from 'vue'
import { localPoint } from '@/layout-context'
import { useMotionStore } from '@/stores/motion'
import { tiltAward, untiltAward } from '@/utils/animations/payout-awards'
import type { StackOrder } from './use-stack-order'

type StackTiltOptions = {
  order: StackOrder
  front_key: ComputedRef<string | undefined>
  cards: Readonly<ShallowRef<HTMLElement[] | null>>
  tilts: Readonly<ShallowRef<HTMLElement[] | null>>
}

export function useStackTilt({ order, front_key, cards, tilts }: StackTiltOptions) {
  const motion = useMotionStore()

  let tilted: HTMLElement | undefined

  function point(key: string, event: PointerEvent) {
    if (motion.quiet || key !== front_key.value) return

    const index = order.domIndexOf(key)
    const card = cards.value?.[index]
    const tilt = tilts.value?.[index]

    if (!card || !tilt) return

    if (tilted !== tilt) rest()

    const { x, y } = localPoint(card, event)
    tilted = tilt
    tiltAward(tilt, x, y)
  }

  function lift(event: PointerEvent) {
    if (event.pointerType === 'touch') rest()
  }

  function rest() {
    if (!tilted) return

    untiltAward(tilted)
    tilted = undefined
  }

  return { point, lift, rest }
}
