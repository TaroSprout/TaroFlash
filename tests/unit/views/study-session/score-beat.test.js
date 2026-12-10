import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/session-machine'
import { SCORE_START, isScoreInput } from '@/views/study-session/score-beat'
import { liveSession, studyState, withDealt } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CTX = { at: NOW, loadout: [], charges: {} }

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

const SWEPT = { type: 'score-swept' }
const BANKED = { type: 'score-banked' }

const HAND = { charges: { draw_again: 1 }, played: [], offer: null }

function live({ phase = 'studying', queue = [1, 2, 3] } = {}) {
  return liveSession({ phase, queue, decks: DECKS })
}

function intend(state, intent) {
  return step(state, { type: 'intent', intent }, CTX).state
}

function send(state, input) {
  return step(state, input, CTX).state
}

function started(queue = [1, 2, 3]) {
  const cover = studyState(live({ phase: 'cover', queue }))
  const hand = intend(cover, { kind: 'deal' })

  return intend(hand, { kind: 'start' })
}

function flippedIn(state) {
  return send(state, { type: 'flip-in-done' })
}

function dealtIn(state) {
  const dealt = send(state, { type: 'deal-in-done' })

  return flippedIn(dealt)
}

function swept(queue) {
  return send(dealtIn(started(queue)), SWEPT)
}

function landed(state) {
  const fallen = send(state, { type: 'fling-landed' })

  return flippedIn(fallen)
}

function graded(state, grade = Rating.Good) {
  const flipped = intend(state, { kind: 'flip' })

  return intend(flipped, { kind: 'grade', grade })
}

function scoreOf(state) {
  const { points, fortune } = state.session.record.score

  return { points, fortune }
}

function arriving(card_id) {
  return { card_id, beat: 'arriving' }
}

describe('isScoreInput', () => {
  test.each([SWEPT, BANKED])('accepts $type', (input) => {
    expect(isScoreInput(input)).toBe(true)
  })

  test('rejects any other input', () => {
    expect(isScoreInput({ type: 'payout-filled', award_count: 0 })).toBe(false)
  })
})

describe('the score beat', () => {
  test('rests on the start score before the session starts', () => {
    const cover = studyState(live({ phase: 'cover' }))

    expect(cover.ui.score).toEqual(SCORE_START)
  })

  test('holds the first card arriving while it deals in', () => {
    const dealing = started()
    const flipping = send(dealing, { type: 'deal-in-done' })

    expect(dealing.ui.score).toEqual({ ...SCORE_START, arrival: arriving(1) })
    expect(flipping.ui.score).toEqual(dealing.ui.score)
  })

  test('sweeps the first card once it has flipped in', () => {
    const sweeping = dealtIn(started())

    expect(sweeping.ui.score).toEqual({ ...SCORE_START, arrival: { card_id: 1, beat: 'sweep' } })
  })

  test('a finished sweep leaves the card swept', () => {
    expect(swept().ui.score).toEqual({ ...SCORE_START, arrival: { card_id: 1, beat: 'swept' } })
  })

  test('a stray completion leaves the beat alone', () => {
    const settled = swept()

    expect(send(settled, SWEPT).ui.score).toBe(settled.ui.score)
    expect(send(settled, BANKED).ui.score).toBe(settled.ui.score)
  })

  test('a pass counts the bank, holding the shown score, while the next card arrives', () => {
    const banking = graded(swept())

    expect(banking.ui.score).toEqual({ ...SCORE_START, bank: 'counting', arrival: arriving(2) })
  })

  test('a finished bank shows the record score and leaves the arrival to its own lane', () => {
    const banking = graded(swept())
    const banked = send(banking, BANKED)

    expect(banked.ui.score).toEqual({
      bank: 'still',
      shown: scoreOf(banking),
      arrival: arriving(2)
    })
    expect(banked.ui.score.shown.points).toBeGreaterThan(0)
  })

  test('the next card sweeps once it flips in, while the bank still counts', () => {
    const sweeping = landed(graded(swept()))

    expect(sweeping.ui.score.bank).toBe('counting')
    expect(sweeping.ui.score.arrival).toEqual({ card_id: 2, beat: 'sweep' })
  })

  test('a grade arriving mid-sweep starts the bank', () => {
    const banking = graded(dealtIn(started()))

    expect(banking.ui.score.bank).toBe('counting')
    expect(banking.ui.score.arrival).toEqual(arriving(2))
  })

  test('a fail with nothing to bank only holds the next card arriving', () => {
    const failed = graded(swept(), Rating.Again)

    expect(failed.ui.score).toEqual({ ...SCORE_START, arrival: arriving(2) })
  })

  test('a fail on the last card rests', () => {
    const failed = graded(swept([1]), Rating.Again)

    expect(failed.ui.score).toEqual(SCORE_START)
  })

  test('a pass on the last card banks, then rests on the record score', () => {
    const banking = graded(swept([1]))
    const banked = send(banking, BANKED)

    expect(banking.ui.score).toMatchObject({ bank: 'counting', arrival: null })
    expect(banked.ui.score).toEqual({ bank: 'still', shown: scoreOf(banking), arrival: null })
  })

  test('leaving the study stage mid-bank rests on the record score', () => {
    const banking = graded(swept([1]))
    const summary = send(banking, { type: 'save-settled', card_id: 1, outcome: 'saved' })

    expect(summary.session.record.phase).toBe('summary')
    expect(summary.ui.score).toEqual({ bank: 'still', shown: scoreOf(banking), arrival: null })
  })

  test('a studying record with no arrival shows its active card already swept', () => {
    const studying = studyState(live())
    const moved = send(studying, { type: 'cards-moved', card_ids: [3], deck_id: 9 })

    expect(moved.ui.score.arrival).toEqual({ card_id: 1, beat: 'swept' })
  })

  test('a swap pays Fortune, banking it while the card it served sweeps at once', () => {
    const session = live({ queue: [1, 2, 3, 4, 5] })
    const score = { ...session.record.score, fortune: 1.2 }
    const record = { ...session.record, score, hand: HAND }
    const studying = studyState({ ...session, record })
    const played = intend(studying, { kind: 'play-hand', key: 'draw_again' })
    const dealt = { type: 'offer-dealt', key: 'draw_again', card_id: 1, rolls: [0, 0, 0] }
    const offered = send(played, dealt)
    const picked = intend(offered, { kind: 'pick-offer', card_id: 3 })
    const banked = send(picked, BANKED)

    expect(picked.ui.score).toMatchObject({
      bank: 'counting',
      arrival: { card_id: 3, beat: 'sweep' }
    })
    expect(banked.ui.score).toEqual({
      bank: 'still',
      shown: scoreOf(picked),
      arrival: { card_id: 3, beat: 'sweep' }
    })
    expect(banked.ui.score.shown.fortune).toBeLessThan(1.2)
  })
})

describe('the score plays', () => {
  function playsOf({ effects }) {
    return effects.filter((effect) => effect.kind === 'play-score').map(({ play }) => play)
  }

  function stepped(state, event, ctx = CTX) {
    return step(state, event, ctx)
  }

  test('the start and its deal-in ask for nothing', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const hand = intend(cover, { kind: 'deal' })
    const starting = stepped(hand, { type: 'intent', intent: { kind: 'start' } })

    expect(playsOf(starting)).toEqual([])
    expect(playsOf(stepped(starting.state, { type: 'deal-in-done' }))).toEqual([])
  })

  test('the first flip-in asks the card to sweep its loadout', () => {
    const flipping = send(started(), { type: 'deal-in-done' })

    expect(playsOf(stepped(flipping, { type: 'flip-in-done' }))).toEqual([
      { beat: 'sweep', card_id: 1, points: expect.any(Number), firings: [] }
    ])
  })

  test("a sweep carries the arriving card's points and firings in slot order", () => {
    const session = live({ phase: 'cover' })
    const record = withDealt(session.record, 1, { is_new: true })
    const hand = intend(studyState({ ...session, record }), { kind: 'deal' })
    const ctx = { ...CTX, loadout: ['beginners_luck'] }
    const starting = step(hand, { type: 'intent', intent: { kind: 'start' } }, ctx).state
    const flipping = send(starting, { type: 'deal-in-done' })

    const [play] = playsOf(stepped(flipping, { type: 'flip-in-done' }))

    expect(play.points).toBeGreaterThan(0)
    expect(play.firings).toEqual([{ key: 'beginners_luck', fortune: expect.any(Number) }])
    expect(play.firings[0].fortune).toBeGreaterThan(0)
  })

  test('a pass asks the header to bank from the shown score to the record', () => {
    const flipped = intend(swept(), { kind: 'flip' })
    const grading = stepped(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Good }
    })

    expect(playsOf(grading)).toEqual([
      { beat: 'bank', from: SCORE_START.shown, to: scoreOf(grading.state) }
    ])
  })

  test('a finished bank asks for nothing', () => {
    expect(playsOf(stepped(graded(swept()), BANKED))).toEqual([])
  })

  test("a fail asks for the next card's sweep only once it flips in", () => {
    const flipped = intend(swept(), { kind: 'flip' })
    const failing = stepped(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Again }
    })
    const fallen = send(failing.state, { type: 'fling-landed' })

    expect(playsOf(failing)).toEqual([])
    expect(playsOf(stepped(fallen, { type: 'flip-in-done' }))).toEqual([
      { beat: 'sweep', card_id: 2, points: expect.any(Number), firings: [] }
    ])
  })

  test('a stray flip-in-done asks for nothing', () => {
    expect(playsOf(stepped(started(), { type: 'flip-in-done' }))).toEqual([])
  })

  test('a finished sweep asks for nothing', () => {
    expect(playsOf(stepped(dealtIn(started()), SWEPT))).toEqual([])
  })
})
