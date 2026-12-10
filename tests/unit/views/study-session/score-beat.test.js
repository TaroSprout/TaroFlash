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

function swept(queue) {
  return send(started(queue), SWEPT)
}

function graded(state, grade = Rating.Good) {
  const flipped = intend(state, { kind: 'flip' })

  return intend(flipped, { kind: 'grade', grade })
}

function scoreOf(state) {
  const { points, fortune } = state.session.record.score

  return { points, fortune }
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

  test('sweeps the loadout over the first card once the session starts', () => {
    expect(started().ui.score).toEqual({ ...SCORE_START, beat: 'sweep', card_id: 1 })
  })

  test('a finished sweep leaves the card pending', () => {
    expect(swept().ui.score).toEqual({ ...SCORE_START, beat: 'pending', card_id: 1 })
  })

  test('a stray completion leaves the beat alone', () => {
    const pending = swept()

    expect(send(pending, SWEPT).ui.score).toBe(pending.ui.score)
    expect(send(pending, BANKED).ui.score).toBe(pending.ui.score)
  })

  test('a pass banks, holding the shown score until the bank completes', () => {
    const banking = graded(swept())

    expect(banking.ui.score).toEqual({ ...SCORE_START, beat: 'bank', card_id: 2 })
  })

  test('a finished bank shows the record score and sweeps the card it served', () => {
    const banking = graded(swept())
    const banked = send(banking, BANKED)

    expect(banked.ui.score).toEqual({ beat: 'sweep', card_id: 2, shown: scoreOf(banking) })
    expect(banked.ui.score.shown.points).toBeGreaterThan(0)
  })

  test('a grade arriving mid-sweep jumps to the bank', () => {
    const banking = graded(started())

    expect(banking.ui.score.beat).toBe('bank')
  })

  test('a fail with nothing to bank sweeps the next card', () => {
    const failed = graded(swept(), Rating.Again)

    expect(failed.ui.score).toEqual({ ...SCORE_START, beat: 'sweep', card_id: 2 })
  })

  test('a fail on the last card rests', () => {
    const failed = graded(swept([1]), Rating.Again)

    expect(failed.ui.score).toEqual(SCORE_START)
  })

  test('a pass on the last card banks, then rests on the record score', () => {
    const banking = graded(swept([1]))
    const banked = send(banking, BANKED)

    expect(banking.ui.score.beat).toBe('bank')
    expect(banked.ui.score).toEqual({ beat: 'rest', card_id: null, shown: scoreOf(banking) })
  })

  test('leaving the study stage mid-bank rests on the record score', () => {
    const banking = graded(swept([1]))
    const summary = send(banking, { type: 'save-settled', card_id: 1, outcome: 'saved' })

    expect(summary.session.record.phase).toBe('summary')
    expect(summary.ui.score).toEqual({ beat: 'rest', card_id: null, shown: scoreOf(banking) })
  })

  test('a swap pays Fortune, banking it before sweeping the card it served', () => {
    const session = live({ queue: [1, 2, 3, 4, 5] })
    const score = { ...session.record.score, fortune: 1.2 }
    const record = { ...session.record, score, hand: HAND }
    const studying = studyState({ ...session, record })
    const played = intend(studying, { kind: 'play-hand', key: 'draw_again' })
    const dealt = { type: 'offer-dealt', key: 'draw_again', card_id: 1, rolls: [0, 0, 0] }
    const offered = send(played, dealt)
    const picked = intend(offered, { kind: 'pick-offer', card_id: 3 })
    const banked = send(picked, BANKED)

    expect(picked.ui.score).toMatchObject({ beat: 'bank', card_id: 3 })
    expect(banked.ui.score).toEqual({ beat: 'sweep', card_id: 3, shown: scoreOf(picked) })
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

  test('the start asks the header to sweep the loadout over the first card', () => {
    const cover = studyState(live({ phase: 'cover' }))
    const hand = intend(cover, { kind: 'deal' })

    expect(playsOf(stepped(hand, { type: 'intent', intent: { kind: 'start' } }))).toEqual([
      { beat: 'sweep', card_id: 1, firings: [] }
    ])
  })

  test("a sweep carries the arriving card's firings in slot order", () => {
    const session = live({ phase: 'cover' })
    const record = withDealt(session.record, 1, { is_new: true })
    const hand = intend(studyState({ ...session, record }), { kind: 'deal' })
    const ctx = { ...CTX, loadout: ['beginners_luck'] }

    const [play] = playsOf(stepped(hand, { type: 'intent', intent: { kind: 'start' } }, ctx))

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

  test('a finished bank asks for the sweep of the card it served', () => {
    const banking = graded(swept())

    expect(playsOf(stepped(banking, BANKED))).toEqual([{ beat: 'sweep', card_id: 2, firings: [] }])
  })

  test("a fail asks only for the next card's sweep", () => {
    const flipped = intend(swept(), { kind: 'flip' })
    const failing = stepped(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Again }
    })

    expect(playsOf(failing)).toEqual([{ beat: 'sweep', card_id: 2, firings: [] }])
  })

  test('a finished sweep asks for nothing', () => {
    expect(playsOf(stepped(started(), SWEPT))).toEqual([])
  })
})
