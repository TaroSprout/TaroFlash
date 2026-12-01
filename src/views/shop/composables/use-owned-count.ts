import { computed, onScopeDispose, shallowRef } from 'vue'
import type { ShopItemKey } from '@shared/shop'
import { useMotionScope } from '@/composables/ui'
import { useMotionStore } from '@/stores/motion'
import { useInventoryStore } from '@/stores/inventory'
import { shopEvents, type ShopPurchased } from '@/stores/shop'
import { bumpCount } from '@/utils/animations/count-bump'
import { settled } from '@/utils/motion/interrupt'

type OwnedCountOptions = {
  item_key: () => ShopItemKey
  target: () => HTMLElement | null
}

type Held = {
  key: ShopItemKey
  count: number
  animation: gsap.core.Timeline
}

export function useOwnedCount({ item_key, target }: OwnedCountOptions) {
  const inventory = useInventoryStore()
  const motion = useMotionStore()
  const motions = useMotionScope()
  const held = shallowRef<Held>()

  const shown = computed(() => {
    const key = item_key()
    const holding = held.value?.key === key ? held.value : undefined

    return holding?.count ?? inventory.ownedCountOf(key)
  })

  const removePurchasedHandler = shopEvents.purchased.on(onPurchased)

  onScopeDispose(removePurchasedHandler)

  function release(animation: gsap.core.Timeline) {
    if (held.value?.animation === animation) held.value = undefined
  }

  function bump(el: HTMLElement, key: ShopItemKey, count: number) {
    held.value?.animation.kill()

    const animation = motions.add(() => bumpCount(el, () => release(animation)))

    held.value = { key, count, animation }
    void settled(animation).then(() => release(animation))
  }

  function onPurchased({ item, owned }: ShopPurchased) {
    const key = item_key()
    const el = target()

    if (item.key !== key || !el || motion.quiet) return

    bump(el, key, owned.from)
  }

  return shown
}
