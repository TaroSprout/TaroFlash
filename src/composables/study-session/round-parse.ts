import { isCount, isStoredId } from '@shared/guards'
import { knownMoons } from '@shared/moons'
import { parsePowerUps } from '@shared/powerups'
import type { RoundScore } from '@type/study-session'
import type { DealtCard, RoundAnswer, RoundDepth, RoundEnding, RoundState } from './round-types'

type StoredRoundAnswer = { card_id: string | number; passed: boolean }

type ParsedProgress = RoundDepth & Pick<RoundState, 'crossed_on' | 'ending'>

export function parseRound(value: unknown): RoundState | undefined {
  if (!isObject(value)) return undefined

  const score = parsedScore(value.score)
  const dealt = parsedDealt(value.dealt)
  const progress = parsedProgress(value)
  const { answers, target } = value

  if (!score || !dealt || !progress || !isFiniteNumber(target)) return undefined
  if (!Array.isArray(answers) || !answers.every(isRoundAnswer)) return undefined

  return {
    score,
    answers: answers.map(roundAnswerOf),
    powerups: parsePowerUps(value.powerups) ?? null,
    dealt,
    target,
    moons: knownMoons(value.moons),
    ...progress
  }
}

function parsedProgress(value: Record<string, unknown>): ParsedProgress | undefined {
  const { tier, boss, crossed_on } = value
  const ending = parsedEnding(value.ending)

  if (!isCount(tier, 0) || typeof boss !== 'boolean') return undefined
  if (!isCrossedOn(crossed_on) || ending === undefined) return undefined

  return { tier, boss, crossed_on: crossed_on === null ? null : String(crossed_on), ending }
}

function parsedEnding(ending: unknown): RoundEnding | null | undefined {
  if (ending === undefined || ending === null) return null
  if (!isObject(ending) || typeof ending.played_out !== 'boolean') return undefined

  return { played_out: ending.played_out }
}

function parsedScore(score: unknown): RoundScore | undefined {
  if (!isObject(score)) return undefined

  const { points, fortune } = score

  if (!isFiniteNumber(points) || !isFiniteNumber(fortune)) return undefined

  return { points, fortune }
}

function roundAnswerOf({ card_id, passed }: StoredRoundAnswer): RoundAnswer {
  return { card_id: String(card_id), passed }
}

export function isRoundAnswer(value: unknown): value is StoredRoundAnswer {
  return isObject(value) && isStoredId(value.card_id) && typeof value.passed === 'boolean'
}

function parsedDealt(dealt: unknown): Record<string, DealtCard> | undefined {
  if (!isObject(dealt) || Array.isArray(dealt)) return undefined

  const parsed: Record<string, DealtCard> = {}

  for (const [card_id, card] of Object.entries(dealt)) {
    if (isStoredId(card_id) && isDealtCard(card)) parsed[card_id] = dealtCardOf(card)
  }

  return parsed
}

function isDealtCard(value: unknown): value is DealtCard {
  if (!isObject(value)) return false

  const { recall, risk, hardness, before_interval, target_retention, foil } = value
  const shares = [recall, risk, hardness]
  const measures = [before_interval, target_retention]
  const flags = [value.learning, value.overdue, value.lapsed, value.hard]

  return (
    shares.every(isUnitNumber) &&
    measures.every(isFiniteNumber) &&
    typeof foil === 'boolean' &&
    flags.every(isOptionalFlag)
  )
}

function dealtCardOf({
  recall,
  risk,
  hardness,
  before_interval,
  target_retention,
  foil,
  learning,
  overdue,
  lapsed,
  hard
}: DealtCard): DealtCard {
  return {
    recall,
    risk,
    hardness,
    before_interval,
    target_retention,
    foil,
    learning: learning === true,
    overdue: overdue === true,
    lapsed: lapsed === true,
    hard: hard === true
  }
}

function isCrossedOn(value: unknown): value is string | number | null {
  return value === null || isStoredId(value)
}

function isOptionalFlag(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean'
}

function isUnitNumber(value: unknown): boolean {
  return isFiniteNumber(value) && value >= 0 && value <= 1
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object'
}
