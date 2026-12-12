import { Rating } from 'ts-fsrs'
import { startPowerUps } from '@shared/powerups'
import { startScore } from '@shared/round'
import { START_POSITION, positionOn } from '@/views/study-session/machine/session-position'
import { IDLE } from '@/views/study-session/machine/session-handoff'
import { SCORE_START, scoreOn } from '@/views/study-session/machine/score-beat'
import { INITIAL } from '@/views/study-session/machine/session-state'

export const DEALT_CARD = {
  recall: 0.5,
  risk: 0,
  hardness: 0,
  is_new: false,
  before_interval: 0,
  target_retention: 0.9,
  foil: false,
  overdue: false,
  lapsed: false,
  hard: false
}

export function intentInput(intent) {
  return { type: 'intent', intent }
}

export function dealtFor(queue) {
  return Object.fromEntries(queue.map((id) => [id, DEALT_CARD]))
}

export function testRound({
  score = startScore(),
  answers = [],
  powerups = null,
  dealt = {},
  target = 1,
  tier = 0,
  boss = false,
  crossed_on = null
} = {}) {
  return { score, answers, powerups, dealt, target, tier, boss, crossed_on }
}

export function withRound(record, changes) {
  return { ...record, round: { ...record.round, ...changes } }
}

export function withDealt(record, card_id, facts = {}) {
  const dealt = { ...record.round.dealt, [card_id]: { ...DEALT_CARD, ...facts } }

  return { ...record, round: { ...record.round, dealt } }
}

export function scheduledGrade(card_id, { passed = true, ...result } = {}) {
  return {
    result: { card_id, deck_id: 1, passed, is_new: false, before_interval: 0, ...result },
    review: { difficulty: 1 },
    prior: { difficulty: 0 },
    log: { rating: passed ? Rating.Good : Rating.Again }
  }
}

export function studyResult(card_id, overrides = {}) {
  return {
    card_id,
    deck_id: 1,
    is_new: false,
    passed: true,
    lapses: 0,
    before_interval: 1,
    after_interval: 2,
    ...overrides
  }
}

export function studyEntry(card_id, overrides = {}) {
  return { card_id, result: studyResult(card_id, overrides), review: {}, prior: {}, save: 'saved' }
}

export function liveSession({
  phase = 'studying',
  queue = [1, 2],
  entries = [],
  score = startScore(),
  sides = {},
  loadout = [],
  powerups = phase === 'cover' ? null : startPowerUps(loadout, {}),
  decks = [],
  climb = { stage: 1, rounds: [] },
  deckOf = () => 1
} = {}) {
  const cards = new Map(queue.map((id) => [id, { id, deck_id: deckOf(id) }]))
  const dealt = dealtFor(queue)
  const record = {
    session_id: 's1',
    deck_ids: [1],
    queue,
    phase,
    entries,
    sides,
    round: testRound({ score, powerups, dealt })
  }

  return { status: 'live', record, cards, decks, climb }
}

const OPENED = { type: 'opened', deck_ids: [1], stored: undefined }

export function studyState(session, ui = {}, at = new Date('2026-03-01T12:00:00Z')) {
  const input = { session, event: OPENED, facts: [], at }
  const { handoff = IDLE } = ui
  const score = scoreOn(SCORE_START, input, handoff).state
  const position = positionOn(START_POSITION, input, { handoff, score })

  return { session, ui: { ...INITIAL.ui, position, score, ...ui } }
}

export function bankingScore() {
  return { ...startScore(), points: 1 }
}
