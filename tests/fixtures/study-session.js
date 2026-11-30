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
  answers = [],
  sides = {},
  decks = [],
  deckOf = () => 1
} = {}) {
  const cards = new Map(queue.map((id) => [id, { id, deck_id: deckOf(id) }]))
  const record = { session_id: 's1', deck_ids: [1], queue, phase, entries, answers, sides }

  return { status: 'live', record, cards, decks }
}

export function arrival(
  session,
  { facts = [], rewarding = true, at = new Date('2026-03-01T12:00:00Z') } = {}
) {
  return { type: 'session-changed', session, facts, rewarding, at }
}

export function categoryPosition(mode = { kind: 'browsing' }, category = 'correct') {
  return { phase: 'summary', view: { kind: 'category', category, mode } }
}
