import { computed, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'

type HeldOrder = { source: Deck[]; order: Deck[] }

export function useHeldOrder(decks: MaybeRefOrGetter<Deck[]>) {
  const held = shallowRef<HeldOrder | null>(null)

  const order = computed(() => {
    const source = toValue(decks)

    return held.value?.source === source ? held.value.order : source
  })

  function hold(dropped: Deck[]) {
    const source = toValue(decks)
    const own = { source, order: dropped }

    held.value = own

    return function release() {
      if (held.value === own) held.value = null
    }
  }

  return { order, hold }
}
