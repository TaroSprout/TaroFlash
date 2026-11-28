import { ref, toValue, type MaybeRefOrGetter } from 'vue'
import type { PayoutAward } from '../payout'

export type StackOrder = ReturnType<typeof useStackOrder>

export function useStackOrder(awards: MaybeRefOrGetter<PayoutAward[]>, is_dealt: boolean) {
  const order = ref<string[]>(is_dealt ? keysOf().reverse() : [])

  function keysOf() {
    return toValue(awards).map(({ key }) => key)
  }

  function keyAt(index: number) {
    return toValue(awards)[index]!.key
  }

  function depthOf(key: string) {
    return order.value.indexOf(key)
  }

  function domIndexOf(key: string) {
    return toValue(awards).findIndex((award) => award.key === key)
  }

  function zIndexOf(key: string) {
    const depth = depthOf(key)

    return depth < 0 ? 0 : toValue(awards).length - depth
  }

  function toFront(key: string) {
    order.value = [key, ...order.value.filter((other) => other !== key)]
  }

  function clear() {
    order.value = []
  }

  function complete() {
    const missing = keysOf().filter((key) => depthOf(key) < 0)

    order.value = [...missing.reverse(), ...order.value]
  }

  return { order, keyAt, depthOf, domIndexOf, zIndexOf, toFront, clear, complete }
}
