import { describe, test, expect } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { step } from '@/views/study-session/machine/session-machine'
import { SCORE_START, isBanking } from '@/views/study-session/machine/score-beat'
import {
  DISMISS_OFFER,
  PLAY_DRAW_AGAIN,
  chooseOffered,
  liveSession,
  offerRolled,
  restoredState,
  studyState,
  testStanding,
  testSteps,
  withDealt,
  withHand,
  withRound
} from '@tests/fixtures/study-session'

const NOW = new Date('2026-03-01T12:00:00Z')

const CTX = { at: NOW, powerups: { equipped: [], charges: {} } }

const DECKS = [{ id: 1, title: 'Deck', starting_side: 'front' }]

const FRESH = { ...SCORE_START, shown: testStanding({ target: 1 }) }

const SWEPT = { type: 'score-swept' }
const BANKED = { type: 'score-banked' }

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
  const { score, target } = state.session.record.round

  return testStanding({ score, target })
}

function offered(queue = [1, 2, 3, 4, 5]) {
  const session = withHand(live({ queue }))
  const played = send(studyState(session), PLAY_DRAW_AGAIN)

  return send(played, offerRolled(queue[0]))
}

function arriving(card_id) {
  return { card_id, beat: 'arriving' }
}

describe('the score beat', () => {
  test('rests on the start score against the round target before the session starts', () => {
    const cover = studyState(live({ phase: 'cover' }))

    expect(cover.ui.score).toEqual(FRESH)
  })

  test('holds the first card arriving while it deals in', () => {
    const dealing = started()
    const flipping = send(dealing, { type: 'deal-in-done' })

    expect(dealing.ui.score).toEqual({ ...FRESH, arrival: arriving(1) })
    expect(flipping.ui.score).toEqual(dealing.ui.score)
  })

  test('a restored round shows the score it had banked at once', () => {
    const { session } = send(graded(swept(['1', '2', '3'])), BANKED)
    const restored = restoredState(session, CTX)

    expect(restored.session.record.round.score.points).toBeGreaterThan(0)
    expect(restored.ui.score).toEqual({
      bank: 'still',
      shown: scoreOf(restored),
      arrival: arriving('2')
    })
  })

  test('sweeps the first card once it has flipped in', () => {
    const sweeping = dealtIn(started())

    expect(sweeping.ui.score).toEqual({ ...FRESH, arrival: { card_id: 1, beat: 'sweep' } })
  })

  test('a finished sweep leaves the card swept', () => {
    expect(swept().ui.score).toEqual({ ...FRESH, arrival: { card_id: 1, beat: 'swept' } })
  })

  test('a stray completion leaves the beat alone', () => {
    const settled = swept()

    expect(send(settled, SWEPT).ui.score).toBe(settled.ui.score)
    expect(send(settled, BANKED).ui.score).toBe(settled.ui.score)
  })

  test('a pass counts the bank, holding the shown score, while the next card arrives', () => {
    const banking = graded(swept())

    expect(banking.ui.score).toEqual({ ...FRESH, bank: 'counting', arrival: arriving(2) })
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

    expect(failed.ui.score).toEqual({ ...FRESH, arrival: arriving(2) })
  })

  test('a fail on the last card rests', () => {
    const failed = graded(swept([1]), Rating.Again)

    expect(failed.ui.score).toEqual(FRESH)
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

  test('a swap pays no Fortune, so nothing banks while the card it served arrives', () => {
    const before = offered()
    const picked = send(before, chooseOffered(3))

    expect(picked.ui.score).toEqual({ ...SCORE_START, arrival: arriving(3) })
    expect(picked.session.record.round.score).toEqual(before.session.record.round.score)
  })

  test('a swapped-in card sweeps only once it has turned face up', () => {
    const picked = send(offered(), chooseOffered(3))
    const turning = send(picked, { type: 'card-returned' })
    const settled = flippedIn(turning)

    expect(turning.ui.score.arrival).toEqual(arriving(3))
    expect(settled.ui.score.arrival).toEqual({ card_id: 3, beat: 'sweep' })
  })

  test('a card back from a dismissed offer stays swept', () => {
    const before = offered()
    const dismissed = send(before, DISMISS_OFFER)
    const settled = flippedIn(send(dismissed, { type: 'card-returned' }))

    expect(before.ui.score.arrival).toEqual({ card_id: 1, beat: 'swept' })
    expect(settled.ui.handoff.phase).toBe('idle')
    expect(settled.ui.score).toEqual(before.ui.score)
  })

  test('a card restored behind an open offer sweeps once it has turned face up', () => {
    const restored = restoredState(offered(['1', '2', '3', '4', '5']).session, CTX)
    const dismissed = send(restored, DISMISS_OFFER)
    const settled = flippedIn(send(dismissed, { type: 'card-returned' }))

    expect(restored.ui.score.arrival).toEqual(arriving('1'))
    expect(dismissed.ui.score.arrival).toEqual(arriving('1'))
    expect(settled.ui.score.arrival).toEqual({ card_id: '1', beat: 'sweep' })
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
      { beat: 'sweep', card_id: 1, points: expect.any(Number), steps: [] }
    ])
  })

  test("a sweep carries the arriving card's points and steps in slot order", () => {
    const session = live({ phase: 'cover' })
    const record = withDealt(session.record, 1, { learning: true })
    const hand = intend(studyState({ ...session, record }), { kind: 'deal' })
    const ctx = { ...CTX, powerups: { equipped: ['beginners_luck'], charges: {} } }
    const starting = step(hand, { type: 'intent', intent: { kind: 'start' } }, ctx).state
    const flipping = send(starting, { type: 'deal-in-done' })

    const [play] = playsOf(stepped(flipping, { type: 'flip-in-done' }))

    expect(play.points).toBeGreaterThan(0)
    expect(play.steps).toEqual(
      testSteps([{ key: 'beginners_luck', fortune: 0.1, points: 0 }], play.points)
    )
  })

  test.each([
    ['swapped-in', chooseOffered(3), [{ beat: 'sweep', card_id: 3 }]],
    ['dismissed', DISMISS_OFFER, []]
  ])(
    'a %s card asks for only the sweep it still owes, on turning face up',
    (_name, closing, sweeps) => {
      const closed = stepped(offered(), closing)
      const returned = stepped(closed.state, { type: 'card-returned' })
      const settled = stepped(returned.state, { type: 'flip-in-done' })

      expect(playsOf(closed)).toEqual([])
      expect(playsOf(returned)).toEqual([])
      expect(playsOf(settled)).toEqual(sweeps.map((sweep) => expect.objectContaining(sweep)))
    }
  )

  test('a pass asks the header to bank from the shown score to the record', () => {
    const flipped = intend(swept(), { kind: 'flip' })
    const grading = stepped(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Good }
    })

    expect(playsOf(grading)).toEqual([
      {
        beat: 'bank',
        from: FRESH.shown,
        to: scoreOf(grading.state),
        steps: [],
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

    const to = scoreOf(grading.state)

    expect(playsOf(grading)).toEqual([
      {
        beat: 'bank',
        from: FRESH.shown,
        to,
        steps: testSteps([{ key: 'consolation', fortune: 0, points: to.points }]),
        crosses_target: expect.any(Boolean)
      }
    ])
    expect(to.points).toBeGreaterThan(0)
  })

  test('a pass that fired its loadout in the sweep banks without firing it again', () => {
    const ctx = { ...CTX, powerups: { equipped: ['beginners_luck'], charges: {} } }
    const session = live({ phase: 'cover' })
    const record = withDealt(session.record, 1, { learning: true })
    const hand = intend(studyState({ ...session, record }), { kind: 'deal' })
    const starting = step(hand, { type: 'intent', intent: { kind: 'start' } }, ctx).state
    const flipped = intend(send(dealtIn(starting), SWEPT), { kind: 'flip' })
    const grading = stepped(flipped, {
      type: 'intent',
      intent: { kind: 'grade', grade: Rating.Good }
    })
    const [play] = playsOf(grading)

    expect(play.to.fortune).toBe(1.1)
    expect(play.steps).toEqual([])
    expect(grading.state.ui.score.bank).toBe('counting')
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
      { beat: 'sweep', card_id: 2, points: expect.any(Number), steps: [] }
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

  test('a second bank crosses while the first, already over the target, still counts', () => {
    const counting = landed(graded(swept()))
    const { points, fortune } = counting.session.record.round.score

    expect(points * fortune).toBeGreaterThan(counting.session.record.round.target)
    expect(counting.ui.score.bank).toBe('counting')
    expect(bankOf(counting).crosses_target).toBe(true)
  })

  test('a restored round past its target banks from its own score, without crossing again', () => {
    const { session } = send(graded(swept(['1', '2', '3'])), BANKED)
    const restored = restoredState(session, CTX)
    const settled = send(dealtIn(restored), SWEPT)
    const bank = bankOf(settled)

    expect(scoreOf(restored).reached).toBe(true)
    expect(bank.crosses_target).toBe(false)
    expect(bank.from).toEqual(scoreOf(restored))
  })

  test('a round with no target never crosses', () => {
    expect(bankOf(swept([1, 2, 3], 0)).crosses_target).toBe(false)
  })
})
