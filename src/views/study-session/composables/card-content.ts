import { shallowRef } from 'vue'
import { createEmptyCard } from 'ts-fsrs'

export function useCardContent() {
  const empty: ReadonlyMap<number, Card> = new Map()
  const cards = shallowRef(empty)

  function setCards(raw: readonly Card[]) {
    const entries = raw.map((card): [number, Card] => [card.id, withReview(card)])

    cards.value = new Map(entries)
  }

  function updateCard(card_id: number, values: Partial<Card>) {
    const card = cards.value.get(card_id)

    if (!card) return

    const next = new Map(cards.value)
    next.set(card_id, { ...card, ...values })
    cards.value = next
  }

  return { cards, setCards, updateCard }
}

function withReview(card: Card): Card {
  const now = new Date()
  const review = card.review ?? (createEmptyCard(now) as Review)

  return { ...card, review }
}
