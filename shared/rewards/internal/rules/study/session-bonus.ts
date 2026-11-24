import { wholePaperclips } from '@shared/rewards/internal/currency.ts'
import { isEvent, type EventOf } from '@shared/rewards/internal/registry/events.ts'
import { key } from '@shared/rewards/internal/registry/keys.ts'
import { defineRule } from '@shared/rewards/internal/rules/define.ts'
import type { Award } from '@shared/rewards/types.ts'
import { firstPasses } from '@shared/rewards/internal/selectors/study.ts'

export const SESSION_BONUS_RATE = 0.2
export const MIN_DIFFICULTY = 1
export const DIFFICULTY_SPAN = 9
export const DIFFICULTY_PRECISION = 1_000_000

const UNITS_PER_PAPERCLIP = Math.round(
  (DIFFICULTY_SPAN * DIFFICULTY_PRECISION) / SESSION_BONUS_RATE
)

const isSessionFinished = isEvent('session.finished')

function difficultyUnits({ payload }: EventOf<'card.rated'>): number {
  const difficulty = Math.max(payload.difficulty, MIN_DIFFICULTY)

  return Math.round((difficulty - MIN_DIFFICULTY) * DIFFICULTY_PRECISION)
}

function sessionBonus(passes: readonly EventOf<'card.rated'>[]): number {
  const units = passes.map(difficultyUnits).reduce((sum, unit) => sum + unit, 0)

  return wholePaperclips(units / UNITS_PER_PAPERCLIP)
}

function applySessionBonus(events: EventOf<'card.rated' | 'session.finished'>[]): Award[] {
  const finished = events.find(isSessionFinished)

  if (!finished) return []

  const passes = firstPasses(events)
  const amount = sessionBonus(passes)

  if (amount <= 0) return []

  return [{ occasion: key('session', { session: finished.payload.session_id }), amount }]
}

export const sessionBonusRule = defineRule({
  key: 'study.session_completion_bonus',
  triggers: ['session.finished'],
  inputs: ['card.rated', 'session.finished'],
  bucket: ({ session_id }) => key('session', { session: session_id }),
  apply: applySessionBonus
})
