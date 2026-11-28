import { computed, shallowRef } from 'vue'
import { emitSfx } from '@/sfx/bus'

type FaceSide = 'front' | 'back'

type Flip = { card_id: number; side: FaceSide }

type CardSidesDeps = {
  startingSideFor: (deck_id?: number) => CardStartingSide
  activeCard: () => Card | undefined
}

export function useCardSides({ startingSideFor, activeCard }: CardSidesDeps) {
  const _rolled_sides = new Map<number, FaceSide>()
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

    const rolled = _rolled_sides.get(card.id) ?? (Math.random() < 0.5 ? 'front' : 'back')
    _rolled_sides.set(card.id, rolled)
    return rolled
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
