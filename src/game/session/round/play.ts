import { payoutOf } from './points'
import type { Answer, DealtCard, Loadout, Round, RoundEvent, RoundStanding } from './types'

export function currentCard({ cards, history }: Round): DealtCard | undefined {
  const answered = history.map(({ card_id }) => card_id)

  return cards.find(({ card_id }) => !answered.includes(card_id))
}

export function slotPowerUps(round: Round, loadout: Loadout): Round {
  const slotted = loadout.map((power_up) => ({ ...power_up }))

  return { ...round, loadout: slotted }
}

export function answerCard(round: Round, { card_id, passed }: Answer): Round {
  if (currentCard(round)?.card_id !== card_id) return round

  return { ...round, history: [...round.history, { kind: 'answer', card_id, passed }] }
}

export function standingOf(round: Round): RoundStanding {
  const { history, target } = round
  const score = history.reduce((sum, event) => sum + bankedBy(round, event), 0)

  return { score, target, reached: score >= target }
}

function bankedBy(round: Round, { card_id, passed }: RoundEvent): number {
  const card = round.cards.find((dealt) => dealt.card_id === card_id)

  if (!passed || !card) return 0

  return payoutOf(round, card)
}
