import { forecastOf } from '@/utils/review-pacing/forecast'
import { SCHEDULER } from '@/utils/review-pacing/scheduler'
import { stageFactor } from '@shared/run-climb'
import { basePoints } from './points'
import type { Deal, DealtCard, Round } from './types'

export function dealRound({ cards, stage, moons, now }: Deal): Round {
  const dealt = cards.map((card) => dealtCard(card, now))

  return {
    cards: dealt,
    moons: [...moons],
    loadout: [],
    target: targetOf(dealt, stage),
    history: []
  }
}

function dealtCard(card: Card, now: Date): DealtCard {
  const { recall, risk, hardness, before_interval, learning, overdue, hard } = forecastOf(
    card,
    SCHEDULER,
    now
  )

  return { card_id: card.id, recall, risk, hardness, before_interval, learning, overdue, hard }
}

function targetOf(cards: readonly DealtCard[], stage: number): number {
  const expected = cards.reduce((sum, card) => sum + card.recall * basePoints(card), 0)

  return Math.ceil(expected * stageFactor(stage))
}
