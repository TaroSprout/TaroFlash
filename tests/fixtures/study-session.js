import { Rating } from 'ts-fsrs'
import { START_POSITION, positionOn } from '@/views/study-session/session-position'
import { previewOn } from '@/views/study-session/rating-preview'
import { INITIAL } from '@/views/study-session/session-state'
import { emptySessionScore } from '@/views/study-session/session-powerups'

export function scheduledGrade(card_id, { passed = true, ...result } = {}) {
  return {
    result: { card_id, deck_id: 1, passed, is_new: false, before_interval: 0, ...result },
    review: { difficulty: 1 },
    prior: { difficulty: 0 },
    log: { rating: passed ? Rating.Good : Rating.Again },
    weight: 1,
    difficulty_factor: 1,
    target_retention: 0.9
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
  decks = [],
  deckOf = () => 1
} = {}) {
  const cards = new Map(queue.map((id) => [id, { id, deck_id: deckOf(id) }]))
  const record = { session_id: 's1', deck_ids: [1], queue, phase, entries, score, sides, loadout }

  return { status: 'live', record, cards, decks }
}

export function studyState(session, ui = {}, at = new Date('2026-03-01T12:00:00Z')) {
  const input = { session, facts: [], at }
  const position = positionOn(START_POSITION, input)
  const preview_at = previewOn(null, input)

  return { session, ui: { ...INITIAL.ui, position, preview_at, ...ui } }
}

export function categoryPosition(mode = { kind: 'browsing' }, category = 'correct') {
  return { phase: 'summary', view: { kind: 'category', category, mode } }
}
