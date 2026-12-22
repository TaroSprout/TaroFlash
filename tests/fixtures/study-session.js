import { Rating } from 'ts-fsrs'
import { startPowerUps } from '@shared/powerups'
import { payoutOf, startScore } from '@/composables/study-session/round-score'
import { standingAt } from '@/composables/study-session'
import { snapshotOf } from '@/composables/study-session/session-snapshot'
import { START_POSITION, positionOn } from '@/views/study-session/machine/session-position'
import { IDLE } from '@/views/study-session/machine/session-handoff'
import { SCORE_START, scoreOn } from '@/views/study-session/machine/score-beat'
import { INITIAL } from '@/views/study-session/machine/session-state'
import { step } from '@/views/study-session/machine/session-machine'

export const DEALT_CARD = {
  recall: 0.5,
  risk: 0,
  hardness: 0,
  before_interval: 14,
  target_retention: 0.9,
  foil: false,
  learning: false,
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
  moons = [],
  crossed_on = null,
  ending = null
} = {}) {
  return { score, answers, powerups, dealt, target, tier, boss, moons, crossed_on, ending }
}

export function testStanding({ score = startScore(), target = 1 } = {}) {
  return standingAt(target, score)
}

export function testPreview(card_id, points, firings = []) {
  return { card_id, ...payoutOf(points, firings) }
}

export function testSteps(firings, points = 0) {
  return payoutOf(points, firings).steps
}

export function testOutcome({
  score = startScore(),
  target = 1,
  bonuses = [],
  spends = [],
  loot = [],
  moon_pack = []
} = {}) {
  const { score: total, reached } = testStanding({ score, target })
  const result = { target, score: total, cleared: reached }

  return { result, bonuses, spends, loot, moon_pack }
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
  const played_out = queue.every((id) => entries.some((entry) => entry.card_id === id))
  const ending = phase === 'ending' || phase === 'summary' ? { played_out } : null
  const record = {
    session_id: 's1',
    deck_ids: ['1'],
    queue,
    phase,
    entries,
    sides,
    round: testRound({ score, powerups, dealt, ending })
  }

  return { status: 'live', record, cards, decks, climb }
}

const OPENED = { type: 'opened', deck_ids: ['1'], stored: undefined }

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

export const PLAY_DRAW_AGAIN = intentInput({
  kind: 'power-up',
  act: { kind: 'play', key: 'draw_again' }
})

export const DISMISS_OFFER = intentInput({ kind: 'power-up', act: { kind: 'dismiss' } })

export function chooseOffered(option) {
  return intentInput({ kind: 'power-up', act: { kind: 'choose', option } })
}

export function offerRolled(card_id = 1) {
  return { type: 'power-up-rolled', key: 'draw_again', card_id, rolls: [0, 0, 0] }
}

export function withHand(session, charges = { draw_again: 1 }) {
  const powerups = startPowerUps([], charges)

  return { ...session, record: withRound(session.record, { powerups }) }
}

export function restoredState({ record, cards, decks, climb }, ctx) {
  const { at } = ctx
  const stored = { ...snapshotOf(record), closed: false }
  const draft = { session_id: 's2', cards: [], sides: {}, tier: 0, moons: [] }
  const events = [
    { type: 'opened', deck_ids: record.deck_ids, stored },
    { type: 'bootstrap-loaded', attempt: 1, decks, climb, draft, at },
    { type: 'restore-loaded', attempt: 1, cards: [...cards.values()], at }
  ]

  return events.reduce((state, event) => step(state, event, ctx).state, INITIAL)
}
