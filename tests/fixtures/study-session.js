import { Rating } from 'ts-fsrs'
import { startPowerUps } from '@shared/powerups'
import { POINTS_PER_CLIP } from '@shared/rewards'
import { START_POSITION, positionOn } from '@/views/study-session/session-position'
import { INITIAL } from '@/views/study-session/session-state'
import { emptySessionScore } from '@/views/study-session/session-powerups'

export const DEALT_CARD = {
  weight: 1,
  difficulty_factor: 1,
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

export function withDealt(record, card_id, facts = {}) {
  return { ...record, dealt: { ...record.dealt, [card_id]: { ...DEALT_CARD, ...facts } } }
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
  score = emptySessionScore(),
  sides = {},
  loadout = [],
  powerups = phase === 'cover' ? null : startPowerUps(loadout, {}),
  decks = [],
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
    score,
    sides,
    powerups,
    dealt
  }

  return { status: 'live', record, cards, decks }
}

export function studyState(session, ui = {}, at = new Date('2026-03-01T12:00:00Z')) {
  const input = { session, facts: [], at }
  const position = positionOn(START_POSITION, input)

  return { session, ui: { ...INITIAL.ui, position, ...ui } }
}

export function bankingScore(clips = 1) {
  return { ...emptySessionScore(), points: clips * POINTS_PER_CLIP }
}
