import { computed, shallowRef } from 'vue'
import { State, TypeConvert } from 'ts-fsrs'

const CLOSE_CALL_RETRIEVABILITY = 0.7
const MAX_CLOSE_CALLS = 2

function isReviewState(card: Card): boolean {
  if (!card.review) return false

  return TypeConvert.state(card.review.state) === State.Review
}

export function useCloseCalls(retrievabilityOf: (card: Card) => number | undefined) {
  const card_ids = shallowRef<number[]>([])

  const earned = computed(() => card_ids.value.length)

  function isCloseCall(card: Card): boolean {
    if (card_ids.value.length >= MAX_CLOSE_CALLS) return false
    if (card_ids.value.includes(card.id)) return false
    if (!isReviewState(card)) return false

    const retrievability = retrievabilityOf(card)

    return retrievability !== undefined && retrievability < CLOSE_CALL_RETRIEVABILITY
  }

  function record(card: Card): number | undefined {
    if (!isCloseCall(card)) return undefined

    card_ids.value = [...card_ids.value, card.id]

    return card_ids.value.length
  }

  function restore(saved_ids: readonly number[]): void {
    const unique = [...new Set(saved_ids)]

    card_ids.value = unique.slice(0, MAX_CLOSE_CALLS)
  }

  function snapshot(): number[] {
    return [...card_ids.value]
  }

  return { earned, record, restore, snapshot }
}
