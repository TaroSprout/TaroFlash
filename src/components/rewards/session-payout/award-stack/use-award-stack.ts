import type { gsap } from 'gsap'
import {
  computed,
  onMounted,
  onScopeDispose,
  ref,
  type MaybeRefOrGetter,
  type ShallowRef
} from 'vue'
import { lowerStack, riseStack } from '@/utils/animations/payout-awards'
import { handBack } from '@/utils/motion/interrupt'
import type { PayoutAward } from '../payout'
import { useStackDeal } from './use-stack-deal'
import { useStackOrder } from './use-stack-order'
import { useStackPeek } from './use-stack-peek'
import { useStackPoses } from './use-stack-poses'
import { useStackSwitch } from './use-stack-switch'
import { useStackTilt } from './use-stack-tilt'

type AwardStackOptions = {
  awards: MaybeRefOrGetter<PayoutAward[]>
  is_dealt: boolean
  section: Readonly<ShallowRef<HTMLElement | null>>
  cards: Readonly<ShallowRef<HTMLElement[] | null>>
  tilts: Readonly<ShallowRef<HTMLElement[] | null>>
}

export function useAwardStack({ awards, is_dealt, section, cards, tilts }: AwardStackOptions) {
  const busy = ref(false)
  const cashing = ref(false)
  const dealt = ref(is_dealt)
  const raised_key = ref<string>()

  const order = useStackOrder(awards, is_dealt)
  const poses = useStackPoses({ order, section, cards, raised_key })
  const peek = useStackPeek({ order, poses, raised_key, busy, dealt, cashing })
  const swap = useStackSwitch({ order, poses, peek, busy, cashing })
  const dealing = useStackDeal({ order, poses, dealt, cashing })

  let rising: gsap.core.Animation | undefined

  const front_key = computed(() => (cashing.value ? undefined : order.order.value[0]))

  const tilt = useStackTilt({ order, front_key, cards, tilts })

  onMounted(() => {
    if (!is_dealt && section.value) lowerStack(section.value)
  })

  onScopeDispose(() => {
    if (rising && section.value) handBack(rising, section.value)
  })

  onScopeDispose(cancel)

  function point(key: string, event: PointerEvent) {
    peek.point(key, event)
    tilt.point(key, event)
  }

  function leave(key: string) {
    peek.leave(key)
    tilt.rest()
  }

  function cash() {
    peek.drop()
    tilt.rest()

    return dealing.cash()
  }

  function cancel() {
    tilt.rest()
    swap.cancel()
    peek.cancel()
    dealing.cancel()
  }

  function rise() {
    if (section.value) rising = riseStack(section.value)
  }

  return {
    front_key,
    depthOf: order.depthOf,
    zIndexOf: order.zIndexOf,
    isTappable: swap.isTappable,
    tap: swap.tap,
    point,
    leave,
    lift: tilt.lift,
    deal: dealing.deal,
    cash,
    cancel,
    rise
  }
}
