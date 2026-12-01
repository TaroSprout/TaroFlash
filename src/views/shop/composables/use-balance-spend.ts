import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import type { ShopItemDeclaration, ShopItemKey } from '@shared/shop'
import { useMotionScope } from '@/composables/ui'
import { useMotionStore } from '@/stores/motion'
import { usePaperclipStore } from '@/stores/paperclips'
import { shopEvents } from '@/stores/shop'
import { countDown, dipPill, driftFloater } from '@/utils/animations/balance-spend'
import { settled } from '@/utils/motion/interrupt'

type BalanceSpendTargets = {
  pill: () => HTMLElement | undefined
  floater: () => HTMLElement | null
}

type Spend = {
  countdown: gsap.core.Tween
  dip: gsap.core.Timeline
  drift: gsap.core.Tween
}

export function useBalanceSpend(targets: BalanceSpendTargets) {
  const paperclips = usePaperclipStore()
  const motion = useMotionStore()
  const motions = useMotionScope()
  const counting = ref<number>()
  const spent = ref(0)
  const spend = shallowRef<Spend>()

  const shown = computed(() => counting.value ?? paperclips.balance)

  const removePurchasedHandler = shopEvents.purchased.on(onPurchased)

  onScopeDispose(removePurchasedHandler)

  function step(value: number) {
    counting.value = value
  }

  function halt({ countdown, dip, drift }: Spend) {
    countdown.kill()
    dip.kill()
    drift.kill()
  }

  function release(countdown: gsap.core.Tween) {
    if (spend.value?.countdown !== countdown) return

    spend.value = undefined
    counting.value = undefined
  }

  function play(from: number, cost: number, pill: HTMLElement, floater: HTMLElement) {
    const to = paperclips.balance ?? from - cost

    if (spend.value) halt(spend.value)

    spent.value = cost
    counting.value = from

    const countdown = motions.add(() => countDown(from, to, step))

    spend.value = {
      countdown,
      dip: motions.add(() => dipPill(pill)),
      drift: motions.add(() => driftFloater(floater))
    }
    void settled(countdown).then(() => release(countdown))
  }

  function onPurchased({ cost }: ShopItemDeclaration<ShopItemKey>) {
    const pill = targets.pill()
    const floater = targets.floater()
    const from = counting.value ?? (paperclips.balance ?? 0) + cost

    if (!pill || !floater || motion.quiet) return

    play(from, cost, pill, floater)
  }

  return { shown, spent }
}
