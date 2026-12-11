import { startPowerUps } from '@shared/powerups'
import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/machine/session-machine'
import { SCORE_START, isBanking, isScoreInput } from '@/views/study-session/machine/score-beat'
import { liveSession, studyState, withDealt, withRound } from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CTX = { at: NOW, powerups: { equipped: [], charges: {} } }

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

const SWEPT = { type: 'score-swept' }
const BANKED = { type: 'score-banked' }

const HAND = startPowerUps([], { draw_again: 1 })

function live({ phase = 'studying', queue = [1, 2, 3], target = 1 } = {}) {
  const session = liveSession({ phase, queue, decks: DECKS })

  return { ...session, record: withRound(session.record, { target }) }
}

function intend(state, intent) {
  return step(state, { type: 'intent', intent }, CTX).state
}

function send(state, input) {
  return step(state, input, CTX).state
}

function started(queue = [1, 2, 3], target = 1) {
  const cover = studyState(live({ phase: 'cover', queue, target }))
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

function swept(queue, target) {
  return send(dealtIn(started(queue, target)), SWEPT)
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
  const { points, fortune } = state.session.record.round.score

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

  test('a summary reached mid-bank keeps counting until the bank lands', () => {
    const banking = graded(swept([1]))
    const summary = send(banking, { type: 'save-settled', card_id: 1, outcome: 'saved' })
    const banked = send(summary, BANKED)

    expect(summary.session.record.phase).toBe('summary')
    expect(summary.ui.score).toEqual(banking.ui.score)
    expect(banked.ui.score).toEqual({ bank: 'still', shown: scoreOf(banking), arrival: null })
  })

  test('isBanking is true only while a bank counts or fires', () => {
    expect(isBanking(SCORE_START)).toBe(false)
    expect(isBanking(graded(swept()).ui.score)).toBe(true)
  })

  test('a studying record with no arrival shows its active card already swept', () => {
    const studying = studyState(live())
    const moved = send(studying, { type: 'cards-moved', card_ids: [3], deck_id: 9 })

    expect(moved.ui.score.arrival).toEqual({ card_id: 1, beat: 'swept' })
  })

  test('a swap pays no Fortune, so nothing banks while the card it served sweeps at once', () => {
    const session = live({ queue: [1, 2, 3, 4, 5] })
    const record = { ...session.record, round: { ...session.record.round, powerups: HAND } }
    const studying = studyState({ ...session, record })
    const played = intend(studying, { kind: 'power-up', act: { kind: 'play', key: 'draw_again' } })
    const dealt = { type: 'power-up-rolled', key: 'draw_again', card_id: 1, rolls: [0, 0, 0] }
    const offered = send(played, dealt)
    const picked = intend(offered, { kind: 'power-up', act: { kind: 'choose', option: 3 } })

    expect(picked.ui.score).toEqual({
      bank: 'still',
      shown: scoreOf(picked),
      arrival: { card_id: 3, beat: 'sweep' }
    })
    expect(picked.ui.score.shown.fortune).toBe(studying.session.record.round.score.fortune)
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
    const ctx = { ...CTX, powerups: { equipped: ['beginners_luck'], charges: {} } }
    const starting = step(hand, { type: 'intent', intent: { kind: 'start' } }, ctx).state
    const flipping = send(starting, { type: 'deal-in-done' })

    const [play] = playsOf(stepped(flipping, { type: 'flip-in-done' }))

    expect(play.points).toBeGreaterThan(0)
    expect(play.firings).toEqual([
      { key: 'beginners_luck', fortune: expect.any(Number), points: 0 }
    ])
    expect(play.firings[0].fortune).toBeGreaterThan(0)
  })

  test('a pass asks the header to bank from the shown score to the record', () => {
    const flipped = intend(swept(), { kind: 'flip' })
    const grading = stepped(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Good }
    })

    expect(playsOf(grading)).toEqual([
      {
        beat: 'bank',
        from: SCORE_START.shown,
        to: scoreOf(grading.state),
        firings: [],
        crosses_target: true
      }
    ])
  })

  test("a fail that Consolation pays carries its firing on the header's bank", () => {
    const ctx = { ...CTX, powerups: { equipped: ['consolation'], charges: {} } }
    const hand = intend(studyState(live({ phase: 'cover' })), { kind: 'deal' })
    const starting = step(hand, { type: 'intent', intent: { kind: 'start' } }, ctx).state
    const flipped = intend(send(dealtIn(starting), SWEPT), { kind: 'flip' })
    const grading = stepped(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Again }
    })

    expect(playsOf(grading)).toEqual([
      {
        beat: 'bank',
        from: SCORE_START.shown,
        to: scoreOf(grading.state),
        firings: [{ key: 'consolation', fortune: 0, points: expect.any(Number) }],
        crosses_target: expect.any(Boolean)
      }
    ])
    expect(scoreOf(grading.state).points).toBeGreaterThan(0)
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

describe('the bank crossing the round target', () => {
  function bankOf(state) {
    const flipped = intend(state, { kind: 'flip' })
    const { effects } = step(
      flipped,
      { type: 'intent', intent: { kind: 'grade', grade: Rating.Good } },
      CTX
    )

    return effects.find((effect) => effect.kind === 'play-score').play
  }

  function passedScore() {
    const { points, fortune } = bankOf(swept([1, 2, 3], 1_000_000)).to

    return points * fortune
  }

  test('a bank from under the target to over it crosses', () => {
    expect(bankOf(swept()).crosses_target).toBe(true)
  })

  test('a bank landing exactly on the target crosses', () => {
    expect(bankOf(swept([1, 2, 3], passedScore())).crosses_target).toBe(true)
  })

  test('a bank that stays under the target does not cross', () => {
    expect(bankOf(swept([1, 2, 3], 1_000_000)).crosses_target).toBe(false)
  })

  test('a bank from a score already over the target does not cross', () => {
    const banked = send(landed(graded(swept())), BANKED)

    expect(bankOf(send(banked, SWEPT)).crosses_target).toBe(false)
  })

  test('a round with no target never crosses', () => {
    expect(bankOf(swept([1, 2, 3], 0)).crosses_target).toBe(false)
  })
})
