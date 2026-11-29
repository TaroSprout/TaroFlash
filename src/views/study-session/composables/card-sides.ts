import { computed, shallowRef } from 'vue'
import { emitSfx } from '@/sfx/bus'
import type { FaceSide, RolledSides } from '../session-record'

type Flip = { card_id: number; side: FaceSide }

type StartingSideFor = (deck_id?: number) => CardStartingSide

type CardSidesDeps = {
  startingSideFor: StartingSideFor
  rolledSides: () => RolledSides
  activeCard: () => Card | undefined
}

export function rollSides(
  cards: readonly Card[],
  startingSideFor: StartingSideFor,
  roll: () => number
): RolledSides {
  const rolled: Record<number, FaceSide> = {}

  for (const card of cards) {
    if (startingSideFor(card.deck_id) === 'random')
      rolled[card.id] = roll() < 0.5 ? 'front' : 'back'
  }

  return rolled
}

export function useCardSides({ startingSideFor, rolledSides, activeCard }: CardSidesDeps) {
  const _flip = shallowRef<Flip | null>(null)

  const active_starting_side = computed(() => {
    const card = activeCard()

    return startingSideForCard(card)
  })

  const current_card_side = computed<FaceSide>(() => {
    const flip = _flip.value

    if (flip && flip.card_id === activeCard()?.id) return flip.side

    return active_starting_side.value
  })

  const is_starting_side = computed(() => current_card_side.value === active_starting_side.value)

  function startingSideForCard(card?: Card): FaceSide {
    if (!card) return 'front'

    const setting = startingSideFor(card.deck_id)

    if (setting !== 'random') return setting

    return rolledSides()[card.id] ?? 'front'
  }

  function flip() {
    emitSfx(is_starting_side.value ? 'card.flip-away' : 'card.flip-back')

    const card = activeCard()

    if (!card) return

    const side = current_card_side.value === 'front' ? 'back' : 'front'
    _flip.value = { card_id: card.id, side }
  }

  function reset() {
    _flip.value = null
  }

  return { current_card_side, is_starting_side, startingSideForCard, flip, reset }
}
