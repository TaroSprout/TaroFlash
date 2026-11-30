import type { ComputedRef, ShallowRef } from 'vue'
import { useCardTilt } from '@/composables/rewards'
import type { StackOrder } from './use-stack-order'

type StackTiltOptions = {
  order: StackOrder
  front_key: ComputedRef<string | undefined>
  cards: Readonly<ShallowRef<HTMLElement[] | null>>
  tilts: Readonly<ShallowRef<HTMLElement[] | null>>
}

export function useStackTilt({ order, front_key, cards, tilts }: StackTiltOptions) {
  const tilt = useCardTilt()

  function point(key: string, event: PointerEvent) {
    if (key !== front_key.value) return

    const index = order.domIndexOf(key)
    const card = cards.value?.[index]
    const target = tilts.value?.[index]

    if (!card || !target) return

    tilt.point(card, target, event)
  }

  return { point, lift: tilt.lift, rest: tilt.rest }
}
