import { afterEach, describe, test, expect, vi } from 'vite-plus/test'
import {
  addFortune,
  consolation,
  DRAW_AGAIN_OFFERS,
  finish,
  grit,
  hotHand,
  longShot,
  steadyHand,
  beginnersLuck,
  redemption,
  startPowerUps
} from '@shared/powerups'
import { bankedClips, FOIL_POINTS_FACTOR, POINTS_PER_CLIP, POINTS_PER_PASS } from '@shared/rewards'
import {
  arrivalPreview,
  emptySessionScore,
  playAnswer,
  playPowerUp,
  scoreAnswer
} from '@/views/study-session/session-powerups'
import { grade } from '@/views/study-session/session-grading'
import { snapshotOf } from '@/views/study-session/session-snapshot'
import { parseSnapshot } from '@/views/study-session/session-snapshot-parse'
import { stop } from '@/views/study-session/session-record'
import { activeId, laterIds } from '@/views/study-session/session-progress'
import {
  DEALT_CARD,
  liveSession,
  scheduledGrade,
  studyEntry,
  withDealt
} from '@tests/fixtures/study-session'

const PLAIN = { difficulty_factor: 1, is_new: false, before_interval: 0, target_retention: 0.9 }

function answer(card_id, passed = true, weight = 1, facts = {}) {
  return { ...PLAIN, card_id, passed, weight, ...facts }
}

function asScoring({ points, fortune, scored, firings = [], history = [] }, loadout = []) {
  const equipped = loadout.map(({ item }) => item.key)
  const powerups = { ...startPowerUps(equipped, {}), firings, history }

  return { score: { points, fortune, scored }, powerups }
}

function flatOf({ score, powerups }) {
  return { ...score, firings: powerups.firings, history: powerups.history }
}

function scoredWith(score, next, loadout) {
  const scoring = asScoring(score, loadout)

  return flatOf(scoreAnswer(scoring, next))
}

function playedWith(score, next, loadout) {
  const scoring = asScoring(score, loadout)
  const { payout, ...played } = playAnswer(scoring, next)

  return { score: flatOf(played), payout }
}

function previewWith(score, arriving, loadout) {
  const scoring = asScoring(score, loadout)

  return arrivalPreview(scoring, arriving)
}

function firedKeys(score) {
  const { powerups } = asScoring(score)

  return finish(powerups).map(({ key }) => key)
}

function scoreOf(answers, loadout = []) {
  return answers.reduce((score, next) => scoredWith(score, next, loadout), emptySessionScore())
}

afterEach(() => {
  vi.restoreAllMocks()
})

const NEW = { is_new: true }
const LONG_HELD = { before_interval: 30 }
const FOIL = { foil: true }
const HARD = { hard: true }

describe('scoreAnswer', () => {
  test('is 0 with no answers', () => {
    expect(scoreOf([]).points).toBe(0)
  })

  test('adds 200 points per full-weight pass', () => {
    const answers = [1, 2, 3, 4, 5].map((id) => answer(id))

    expect(scoreOf(answers).points).toBeCloseTo(1000)
  })

  test('scales each pass by its weight', () => {
    const answers = [answer(1, true, 0.5), answer(2, true, 0.25)]

    expect(scoreOf(answers).points).toBeCloseTo(150)
  })

  test('ignores failed answers', () => {
    expect(scoreOf([answer(1, false), answer(2)]).points).toBeCloseTo(200)
  })

  test('counts only the first pass of a card', () => {
    const answers = [answer(1, true, 0.5), answer(1, true, 1)]

    expect(scoreOf(answers).points).toBeCloseTo(100)
  })

  test('a fail scores the card, so a later pass of it adds nothing', () => {
    expect(scoreOf([answer(1, false), answer(1, true, 0.5)]).points).toBe(0)
  })

  test('a fail after the first pass does not take it back', () => {
    expect(scoreOf([answer(1), answer(1, false)]).points).toBeCloseTo(200)
  })

  test('scales each pass by its difficulty factor', () => {
    const answers = [
      answer(1, true, 1, { difficulty_factor: 0.25 }),
      answer(2, true, 0.5, { difficulty_factor: 0.625 })
    ]

    expect(scoreOf(answers).points).toBeCloseTo(0.25 * 200 + 0.5 * 0.625 * 200)
  })

  test('a fail scores nothing whatever its difficulty factor', () => {
    expect(scoreOf([answer(1, false, 1, { difficulty_factor: 1 })]).points).toBe(0)
  })

  test('records each scored card once', () => {
    expect(scoreOf([answer(1), answer(2, false), answer(1), answer(3)]).scored).toEqual([1, 2, 3])
  })

  test('keeps the base fortune of 1', () => {
    expect(scoreOf([answer(1)]).fortune).toBe(1)
  })
})

describe('scoreAnswer with foil', () => {
  test('a foil pass scores the foil factor times its points', () => {
    expect(scoreOf([answer(1, true, 0.5, FOIL)]).points).toBeCloseTo(100 * FOIL_POINTS_FACTOR)
  })

  test('a foil fail scores nothing', () => {
    expect(scoreOf([answer(1, false, 1, FOIL)]).points).toBe(0)
  })

  test("a slotted power-up's Fortune change is the same for a foil and a plain answer", () => {
    const plain = scoreOf([answer(1, true, 1, NEW)], [beginnersLuck])
    const foil = scoreOf([answer(1, true, 1, { ...NEW, ...FOIL })], [beginnersLuck])

    expect(foil.fortune).toBe(plain.fortune)
    expect(foil.firings).toEqual(plain.firings)
    expect(bankedClips(foil)).toBe(Math.floor((200 * FOIL_POINTS_FACTOR * 1.1) / POINTS_PER_CLIP))
  })

  test('the appended history entry carries foil', () => {
    const foil = answer(1, true, 1, FOIL)

    expect(scoreOf([foil]).history).toEqual([{ kind: 'answer', answer: foil }])
  })
})

describe('scoreAnswer with Grit', () => {
  test('a pass after two tough fails raises Fortune by two tenths', () => {
    const answers = [answer(1, false, 1, HARD), answer(2, false, 1, HARD), answer(3)]
    const score = scoreOf(answers, [grit])

    expect(score.fortune).toBe(1.2)
    expect(score.firings).toEqual([{ card_id: 3, key: 'grit' }])
  })

  test('previews the waiting stacks on the arriving card', () => {
    const from = scoreOf([answer(1, false, 1, HARD)], [grit])
    const preview = previewWith(from, { ...DEALT_CARD, card_id: 9 }, [grit])

    expect(preview.firings).toEqual([{ key: 'grit', fortune: 0.1, points: 0 }])
  })
})

describe('scoreAnswer with Long Shot', () => {
  test('a passed tough card scores half again its points, Fortune untouched', () => {
    const score = scoreOf([answer(1, true, 0.5, HARD)], [longShot])

    expect(score.points).toBeCloseTo(1.5 * 0.5 * POINTS_PER_PASS)
    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'long_shot' }])
  })

  test('pays its points apart from the base points of the card', () => {
    const { payout } = playedWith(emptySessionScore(), answer(1, true, 0.5, HARD), [longShot])

    expect(payout.points).toBeCloseTo(0.5 * POINTS_PER_PASS)
    expect(payout.firings).toEqual([
      { key: 'long_shot', fortune: 0, points: 0.25 * POINTS_PER_PASS }
    ])
  })

  test('an easier pass scores its plain points', () => {
    expect(scoreOf([answer(1, true, 0.5)], [longShot]).points).toBeCloseTo(0.5 * POINTS_PER_PASS)
  })

  test('previews its points on an arriving tough card', () => {
    const card = { ...DEALT_CARD, card_id: 9, weight: 0.5, hard: true }
    const preview = previewWith(emptySessionScore(), card, [longShot])

    expect(preview.points).toBeCloseTo(0.5 * POINTS_PER_PASS)
    expect(preview.firings).toEqual([
      { key: 'long_shot', fortune: 0, points: 0.25 * POINTS_PER_PASS }
    ])
  })
})

describe('scoreAnswer with Consolation', () => {
  test('a fail scores a fifth of its pass points before Fortune', () => {
    const score = scoreOf([answer(1, false, 0.5)], [consolation])

    expect(score.points).toBeCloseTo(0.2 * 0.5 * POINTS_PER_PASS)
    expect(score.fortune).toBe(1)
    expect(score.scored).toEqual([1])
    expect(score.firings).toEqual([{ card_id: 1, key: 'consolation' }])
  })

  test('pays its points as a firing on a card whose own points are nothing', () => {
    const { payout } = playedWith(emptySessionScore(), answer(1, false, 0.5), [consolation])

    expect(payout.points).toBe(0)
    expect(payout.firings).toEqual([
      { key: 'consolation', fortune: 0, points: 0.1 * POINTS_PER_PASS }
    ])
  })

  test('a pass scores its plain points', () => {
    expect(scoreOf([answer(1, true, 0.5)], [consolation]).points).toBeCloseTo(0.5 * POINTS_PER_PASS)
  })

  test('a failed card scores once, so a later pass of it adds nothing', () => {
    const score = scoreOf([answer(1, false, 0.5), answer(1, true, 0.5)], [consolation])

    expect(score.points).toBeCloseTo(0.1 * POINTS_PER_PASS)
  })

  test('never shows on the arriving card', () => {
    const card = { ...DEALT_CARD, card_id: 9, weight: 0.5 }

    expect(previewWith(emptySessionScore(), card, [consolation]).firings).toEqual([])
  })
})

describe('scoreAnswer with a loadout', () => {
  test('an empty loadout keeps the base fortune and fires nothing', () => {
    const score = scoreOf([answer(1, true, 1, NEW)])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a slotted power-up whose condition a pass meets raises fortune by its payoff', () => {
    const score = scoreOf([answer(1, true, 1, NEW)], [beginnersLuck])

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
  })

  test('a pass that misses the condition leaves fortune alone', () => {
    const score = scoreOf([answer(1)], [beginnersLuck])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a failed new card fires nothing', () => {
    const score = scoreOf([answer(1, false, 1, NEW)], [beginnersLuck])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a failed long-held card fires nothing', () => {
    const score = scoreOf([answer(1, false, 1, LONG_HELD)], [steadyHand])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a power-up that fires on a fail applies its change and records the firing', () => {
    vi.spyOn(beginnersLuck, 'fires').mockImplementation(({ answer }) => !answer.passed)
    const score = scoreOf([answer(1, false)], [beginnersLuck])

    expect(score.points).toBe(0)
    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
  })

  test('a fail then a pass of the same new card fires nothing', () => {
    const score = scoreOf([answer(1, false, 1, NEW), answer(1, true, 1, NEW)], [beginnersLuck])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a re-pass of a scored card pays no second boost', () => {
    const score = scoreOf([answer(1, true, 1, NEW), answer(1, true, 1, NEW)], [beginnersLuck])

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
  })

  test('a fail after the pass of a new card pays no second boost', () => {
    const score = scoreOf([answer(1, true, 1, NEW), answer(1, false, 1, NEW)], [beginnersLuck])

    expect(score.fortune).toBe(1.1)
  })

  test('a power-up firing on several cards records a firing per card', () => {
    const answers = [1, 2, 3].map((id) => answer(id, true, 1, NEW))
    const score = scoreOf(answers, [beginnersLuck])

    expect(score.fortune).toBe(1.3)
    expect(score.firings).toEqual([
      { card_id: 1, key: 'beginners_luck' },
      { card_id: 2, key: 'beginners_luck' },
      { card_id: 3, key: 'beginners_luck' }
    ])
  })

  test('both power-ups firing on different cards each pay and are both recorded', () => {
    const answers = [answer(1, true, 1, NEW), answer(2, true, 1, LONG_HELD)]
    const score = scoreOf(answers, [beginnersLuck, steadyHand])

    expect(score.fortune).toBe(1.2)
    expect(score.firings).toEqual([
      { card_id: 1, key: 'beginners_luck' },
      { card_id: 2, key: 'steady_hand' }
    ])
  })

  test("Beginner's Luck raises 0.1 per new pass", () => {
    const answers = [answer(1, true, 1, NEW), answer(2, true, 1, NEW)]

    expect(scoreOf(answers, [beginnersLuck]).fortune).toBe(1.2)
  })

  test('Steady Hand raises 0.1 on a pass held 21 days', () => {
    expect(scoreOf([answer(1, true, 1, { before_interval: 21 })], [steadyHand]).fortune).toBe(1.1)
  })

  test('Steady Hand raises nothing on a pass held 20 days', () => {
    expect(scoreOf([answer(1, true, 1, { before_interval: 20 })], [steadyHand]).fortune).toBe(1)
  })

  test('both equipped, a new pass raises 0.1 once', () => {
    const score = scoreOf([answer(1, true, 1, NEW)], [beginnersLuck, steadyHand])

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
  })

  test('both power-ups firing on one new long-held pass raise fortune to 1.2', () => {
    const score = scoreOf(
      [answer(1, true, 1, { ...NEW, ...LONG_HELD })],
      [beginnersLuck, steadyHand]
    )

    expect(score.fortune).toBe(1.2)
    expect(firedKeys(score)).toEqual(['beginners_luck', 'steady_hand'])
  })
})

describe('scoreAnswer history', () => {
  test('records every answer in order, fails included', () => {
    const answers = [answer(1, false), answer(2), answer(3, false, 1, NEW)]

    expect(scoreOf(answers).history).toEqual(
      answers.map((next) => ({ kind: 'answer', answer: next }))
    )
  })

  test('records nothing for a card already passed', () => {
    expect(scoreOf([answer(1), answer(1, false), answer(1)]).history).toHaveLength(1)
  })

  test('shows a power-up the earlier entries, without the current answer', () => {
    const seen = []
    vi.spyOn(beginnersLuck, 'fires').mockImplementation((play) => {
      seen.push(play.history.length)

      return false
    })

    scoreOf([answer(1), answer(2, false), answer(3)], [beginnersLuck])

    expect(seen).toEqual([0, 1, 2])
  })
})

describe('replaying a saved history', () => {
  const LOADOUT = ['beginners_luck', 'steady_hand']

  function graded(record, card_id, { passed, ...facts }) {
    return grade(withDealt(record, card_id, facts), scheduledGrade(card_id, { passed })).record
  }

  function picked(record, card_id) {
    const played = playPowerUp(record, { kind: 'play', key: 'draw_again' }).record
    const rolled = { kind: 'rolled', key: 'draw_again', card_id: 3, rolls: [0, 0, 0] }
    const dealt = playPowerUp(played, rolled).record

    return playPowerUp(dealt, { kind: 'choose', option: card_id }).record
  }

  function played() {
    const { record } = liveSession({ queue: [1, 2, 3, 4, 5, 6] })
    const powerups = startPowerUps(LOADOUT, { draw_again: 1 })
    const first = graded({ ...record, closed: false, powerups }, 1, { is_new: true })
    const second = graded(first, 2, { is_new: true, before_interval: 30 })
    const swapped = picked(second, 5)
    const third = graded(swapped, 5, { before_interval: 30 })
    const fourth = graded(third, 4, { passed: false, is_new: true })

    return graded(fourth, 3, { is_new: true })
  }

  function replayedEntry({ score, powerups }, entry) {
    if (entry.kind === 'answer') return scoreAnswer({ score, powerups }, entry.answer)

    return { score, powerups: { ...powerups, history: [...powerups.history, entry] } }
  }

  function replayed(history) {
    const unplayed = { score: emptySessionScore(), powerups: startPowerUps(LOADOUT, {}) }

    return flatOf(history.reduce(replayedEntry, unplayed))
  }

  test('rebuilds the live points, Fortune, firings and history, Draw Again included', () => {
    const live = played()
    const saved = JSON.parse(JSON.stringify(snapshotOf(live)))
    const { history } = parseSnapshot(saved).powerups

    expect(history.map(({ kind }) => kind)).toEqual([
      'answer',
      'answer',
      'hand-play',
      'answer',
      'answer',
      'answer'
    ])
    expect(live.score.fortune).toBe(1.5)
    expect(replayed(history)).toEqual(flatOf(live))
  })

  test('rebuilds the live points and Fortune of a foil pass', () => {
    const { record } = liveSession({ queue: [1, 2, 3], loadout: LOADOUT })
    const foiled = graded({ ...record, closed: false }, 1, { is_new: true, foil: true })
    const plain = graded({ ...record, closed: false }, 1, { is_new: true })
    const live = graded(foiled, 2, { is_new: true })
    const saved = JSON.parse(JSON.stringify(snapshotOf(live)))
    const { history } = parseSnapshot(saved).powerups

    expect(history[0].answer.foil).toBe(true)
    expect(foiled.score.points).toBe(plain.score.points * FOIL_POINTS_FACTOR)
    expect(foiled.score.fortune).toBe(plain.score.fortune)
    expect(replayed(history)).toEqual(flatOf(live))
  })
})

describe('scoreAnswer with hot hand', () => {
  function run(count, target_retention) {
    return Array.from({ length: count }, (_, i) => answer(i + 1, true, 1, { target_retention }))
  }

  test('a 20-pass run at 90% ends at Fortune 4.0', () => {
    expect(scoreOf(run(20, 0.9), [hotHand]).fortune).toBe(4)
  })

  test('a 20-pass run at 80% ends at Fortune 6.7', () => {
    expect(scoreOf(run(20, 0.8), [hotHand]).fortune).toBe(6.7)
  })

  test('a session with no qualifying pass fires nothing', () => {
    const score = scoreOf(run(5, 0.9), [hotHand])

    expect(score.fortune).toBe(1)
    expect(firedKeys(score)).toEqual([])
  })

  test('a session that fires lists hot_hand once', () => {
    expect(firedKeys(scoreOf(run(8, 0.9), [hotHand]))).toEqual(['hot_hand'])
  })
})

describe('fortune folding', () => {
  function played(answers, loadout) {
    return answers.reduce(
      ({ score, payouts }, next) => {
        const { score: after, payout } = playedWith(score, next, loadout)

        return { score: after, payouts: [...payouts, payout] }
      },
      { score: emptySessionScore(), payouts: [] }
    )
  }

  function folded(payouts) {
    const deltas = payouts.flatMap(({ firings }) => firings.map(({ fortune }) => fortune))

    return deltas.reduce(addFortune, emptySessionScore().fortune)
  }

  function run(count) {
    return Array.from({ length: count }, (_, i) =>
      answer(i + 1, true, 1, { target_retention: 0.9 })
    )
  }

  test.each([
    [5, 1, []],
    [6, 1.1, [{ key: 'hot_hand', fortune: 0.1, points: 0 }]],
    [10, 1.5, [{ key: 'hot_hand', fortune: 0.1, points: 0 }]],
    [11, 1.7, [{ key: 'hot_hand', fortune: 0.2, points: 0 }]],
    [16, 2.8, [{ key: 'hot_hand', fortune: 0.3, points: 0 }]],
    [20, 4, [{ key: 'hot_hand', fortune: 0.3, points: 0 }]]
  ])('a %i-pass Hot Hand run ends at Fortune %d', (count, fortune, last) => {
    const { score, payouts } = played(run(count), [hotHand])

    expect(score.fortune).toBe(fortune)
    expect(payouts.at(-1).firings).toEqual(last)
    expect(folded(payouts)).toBe(score.fortune)
  })

  test('a 20-pass Hot Hand run at 80% folds its firings to Fortune 6.7', () => {
    const answers = Array.from({ length: 20 }, (_, i) =>
      answer(i + 1, true, 1, { target_retention: 0.8 })
    )
    const { score, payouts } = played(answers, [hotHand])

    expect(score.fortune).toBe(6.7)
    expect(folded(payouts)).toBe(6.7)
  })

  test('Steady Hand and Redemption on one answer each pay a tenth', () => {
    const pass = answer(1, true, 1, { ...LONG_HELD, overdue: true })
    const { score, payouts } = played([pass], [steadyHand, redemption])

    expect(score.fortune).toBe(1.2)
    expect(payouts[0].firings).toEqual([
      { key: 'steady_hand', fortune: 0.1, points: 0 },
      { key: 'redemption', fortune: 0.1, points: 0 }
    ])
    expect(folded(payouts)).toBe(1.2)
  })

  test('Hot Hand, Steady Hand and Redemption on one answer fold to the tenth', () => {
    const pass = answer(11, true, 1, { ...LONG_HELD, overdue: true, target_retention: 0.9 })
    const { score, payouts } = played([...run(10), pass], [hotHand, steadyHand, redemption])

    expect(score.fortune).toBe(1.9)
    expect(payouts.at(-1).firings).toEqual([
      { key: 'hot_hand', fortune: 0.2, points: 0 },
      { key: 'steady_hand', fortune: 0.1, points: 0 },
      { key: 'redemption', fortune: 0.1, points: 0 }
    ])
    expect(folded(payouts)).toBe(1.9)
  })
})

describe('playAnswer', () => {
  const NEW_LONG_HELD = { ...NEW, ...LONG_HELD }

  test('scores exactly as scoreAnswer does', () => {
    const from = scoreOf([answer(1, true, 1, NEW)], [beginnersLuck])
    const next = answer(2, true, 0.5, NEW_LONG_HELD)
    const loadout = [beginnersLuck, steadyHand]

    expect(playedWith(from, next, loadout).score).toEqual(scoredWith(from, next, loadout))
  })

  test('pays out the pass points and each firing with its Fortune raise, in slot order', () => {
    const pass = answer(1, true, 0.5, NEW_LONG_HELD)

    const forward = playedWith(emptySessionScore(), pass, [steadyHand, beginnersLuck]).payout
    const reverse = playedWith(emptySessionScore(), pass, [beginnersLuck, steadyHand]).payout

    expect(forward).toEqual({
      points: 0.5 * POINTS_PER_PASS,
      firings: [
        { key: 'steady_hand', fortune: 0.1, points: 0 },
        { key: 'beginners_luck', fortune: 0.1, points: 0 }
      ]
    })
    expect(reverse.firings.map(({ key }) => key)).toEqual(['beginners_luck', 'steady_hand'])
  })

  test('a fail pays out nothing', () => {
    const fail = answer(1, false, 1, NEW_LONG_HELD)

    const { payout } = playedWith(emptySessionScore(), fail, [beginnersLuck, steadyHand])

    expect(payout).toEqual({ points: 0, firings: [] })
  })

  test('a card already scored pays out nothing', () => {
    const from = scoreOf([answer(1)])

    expect(playedWith(from, answer(1), [beginnersLuck]).payout).toEqual({ points: 0, firings: [] })
  })
})

describe('arrivalPreview', () => {
  function arriving(card_id, facts = {}) {
    return { ...DEALT_CARD, card_id, ...facts }
  }

  test('previews exactly what a pass of the arriving card then banks', () => {
    const loadout = [beginnersLuck, steadyHand]
    const from = scoreOf([answer(1, true, 1, NEW)], loadout)
    const card = arriving(2, { ...NEW, ...LONG_HELD, weight: 0.4 })

    const preview = previewWith(from, card, loadout)
    const banked = scoredWith(from, { ...card, passed: true }, loadout)
    const raised = preview.firings.reduce((sum, { fortune }) => sum + fortune, 0)

    expect(preview.card_id).toBe(2)
    expect(from.points + preview.points).toBeCloseTo(banked.points)
    expect(from.fortune + raised).toBeCloseTo(banked.fortune)
    expect(preview.firings.map(({ key }) => key)).toEqual(
      banked.firings.slice(from.firings.length).map(({ key }) => key)
    )
  })

  test('fires Hot Hand only once the run so far fills it', () => {
    const run = Array.from({ length: 5 }, (_, i) => answer(i + 1))

    const cold = previewWith(emptySessionScore(), arriving(9), [hotHand])
    const hot = previewWith(scoreOf(run, [hotHand]), arriving(9), [hotHand])

    expect(cold.firings).toEqual([])
    expect(hot.firings).toEqual([{ key: 'hot_hand', fortune: 0.1, points: 0 }])
  })

  test.each([
    ['an overdue', { overdue: true }],
    ['an overdue and lapsed', { overdue: true, lapsed: true }]
  ])('shows one Redemption firing of a tenth for %s arriving card', (_, facts) => {
    const preview = previewWith(emptySessionScore(), arriving(9, facts), [redemption])

    expect(preview.firings).toEqual([{ key: 'redemption', fortune: 0.1, points: 0 }])
  })

  test.each([
    ['a plain', {}],
    ['a lapsed but not overdue', { lapsed: true }]
  ])('shows no Redemption firing for %s arriving card', (_, facts) => {
    expect(previewWith(emptySessionScore(), arriving(9, facts), [redemption]).firings).toEqual([])
  })

  test('leaves the running score untouched', () => {
    const from = scoreOf([answer(1)])
    const before = structuredClone(from)

    previewWith(from, arriving(2), [beginnersLuck])

    expect(from).toEqual(before)
  })
})

describe('firedKeys', () => {
  test('is empty when nothing fired', () => {
    expect(firedKeys(emptySessionScore())).toEqual([])
  })

  test('lists a power-up that fired on several cards once', () => {
    const answers = [1, 2, 3].map((id) => answer(id, true, 1, NEW))

    expect(firedKeys(scoreOf(answers, [beginnersLuck]))).toEqual(['beginners_luck'])
  })

  test('lists redemption once it fired on a pass', () => {
    const answers = [answer(1, true, 1, { overdue: true }), answer(2, true, 1, { overdue: true })]

    expect(firedKeys(scoreOf(answers, [redemption]))).toEqual(['redemption'])
  })

  test('leaves redemption out when it never fired', () => {
    const answers = [answer(1), answer(2, false, 1, { overdue: true, lapsed: true })]

    expect(firedKeys(scoreOf(answers, [redemption]))).toEqual([])
  })

  test('lists keys in the order they first fired', () => {
    const answers = [
      answer(1, true, 1, LONG_HELD),
      answer(2, true, 1, NEW),
      answer(3, true, 1, LONG_HELD)
    ]

    expect(firedKeys(scoreOf(answers, [beginnersLuck, steadyHand]))).toEqual([
      'steady_hand',
      'beginners_luck'
    ])
  })
})

describe('bankedClips over scored answers', () => {
  test('banks thirty-three clips for ten full-weight passes', () => {
    const answers = Array.from({ length: 10 }, (_, i) => answer(i + 1))

    expect(bankedClips(scoreOf(answers))).toBe(33)
  })

  test('banks ten clips for three full-weight passes at full difficulty', () => {
    const answers = [1, 2, 3].map((id) => answer(id))

    expect(bankedClips(scoreOf(answers))).toBe(10)
  })

  test('banks two clips for three full-weight passes at the difficulty floor', () => {
    const answers = [1, 2, 3].map((id) => answer(id, true, 1, { difficulty_factor: 0.25 }))

    expect(bankedClips(scoreOf(answers))).toBe(2)
  })

  test('banks nothing for one full-weight pass at the difficulty floor', () => {
    const answers = [answer(1, true, 1, { difficulty_factor: 0.25 })]

    expect(bankedClips(scoreOf(answers))).toBe(0)
  })
})

describe('bankedClips over a boosted score', () => {
  test('banks against the raised fortune', () => {
    const answers = Array.from({ length: 10 }, (_, i) => answer(i + 1, true, 1, NEW))

    expect(bankedClips(scoreOf(answers, [beginnersLuck]))).toBe(66)
  })
})

const ROLLS = [0, 0, 0]

function handRecord({
  queue = [1, 2, 3, 4, 5, 6],
  fortune = 1,
  charges = { draw_again: 1 },
  played = [],
  pending = null,
  entries = [],
  phase = 'studying'
} = {}) {
  const { record } = liveSession({ queue, entries, phase })
  const score = { ...emptySessionScore(), fortune }

  const powerups = { ...startPowerUps([], charges), played, pending }

  return { ...record, score, powerups }
}

function played(record) {
  return playPowerUp(record, { kind: 'play', key: 'draw_again' })
}

function rolled(record, { card_id, rolls }) {
  return playPowerUp(record, { kind: 'rolled', key: 'draw_again', card_id, rolls })
}

function dealt(record, rolls = ROLLS) {
  const card_id = activeId(record)

  return rolled(record, { card_id, rolls }).record
}

function picked(record, option) {
  return playPowerUp(record, { kind: 'choose', option })
}

function dismissed(record) {
  return playPowerUp(record, { kind: 'dismiss' })
}

function openOffered(record) {
  return dealt(played(record).record)
}

describe('playPowerUp play', () => {
  test('asks for an offer of the Draw Again offer count, spending nothing', () => {
    const before = handRecord()
    const { record, effects, facts } = played(before)

    expect(record).toBe(before)
    expect(effects).toEqual([
      { kind: 'roll-power-up', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
    expect(facts).toEqual([])
  })

  test('is played at the starting Fortune', () => {
    const { effects } = played(handRecord({ fortune: 1 }))

    expect(effects).toEqual([
      { kind: 'roll-power-up', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test.each([
    [[1, 2], [2]],
    [
      [1, 2, 3],
      [2, 3]
    ]
  ])('with queue %j offers every later card directly', (queue, offered) => {
    const { record, effects } = played(handRecord({ queue }))

    expect(effects).toEqual([])
    expect(record.powerups.pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: offered,
      open: true
    })
  })

  test('offers the whole pool without a roll when it is exactly the offer count', () => {
    const { record, effects } = played(handRecord({ queue: [1, 2, 3, 4] }))

    expect(effects).toEqual([])
    expect(record.powerups.pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: [2, 3, 4],
      open: true
    })
  })

  test('asks for a roll once the pool is one bigger than the offer count', () => {
    const { effects } = played(handRecord({ queue: [1, 2, 3, 4, 5] }))

    expect(effects).toEqual([
      { kind: 'roll-power-up', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test('is refused on the last card', () => {
    const last = handRecord({ queue: [1, 2], entries: [studyEntry(1)] })

    expect(played(last).record).toBe(last)
    expect(played(last).effects).toEqual([])
  })

  test('is refused once every charge is played', () => {
    const spent = handRecord({ played: ['draw_again'] })

    expect(played(spent).effects).toEqual([])
  })

  test('is refused off the studying phase', () => {
    expect(played(handRecord({ phase: 'cover' })).effects).toEqual([])
  })

  test('is refused while an offer is already open', () => {
    const open = openOffered(handRecord())

    expect(played(open).record).toBe(open)
  })
})

describe('playPowerUp rolled', () => {
  test('opens an offer of distinct later cards from the rolls', () => {
    const record = openOffered(handRecord())

    expect(record.powerups.pending).toEqual({
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: [2, 3, 4],
      open: true
    })
  })

  test('draws each roll from the cards still left', () => {
    const record = dealt(handRecord(), [0.99, 0.99, 0])

    expect(record.powerups.pending.options).toEqual([6, 5, 2])
  })

  test('spends nothing', () => {
    const before = handRecord()
    const record = dealt(before)

    expect(record.score).toEqual(before.score)
    expect(record.powerups.played).toEqual([])
  })

  test('is ignored once its card is no longer active', () => {
    const before = handRecord({ entries: [studyEntry(1)] })
    const { record } = rolled(before, { card_id: 1, rolls: ROLLS })

    expect(record).toBe(before)
  })
})

describe('playPowerUp choose', () => {
  test('swaps the picked card into the active slot and pays a charge, no Fortune', () => {
    const open = openOffered(handRecord({ fortune: 1.4 }))
    const { record, facts } = picked(open, 3)

    expect(record.queue).toEqual([3, 2, 1, 4, 5, 6])
    expect(record.score.fortune).toBe(1.4)
    expect(record.powerups.played).toEqual(['draw_again'])
    expect(record.powerups.pending).toBeNull()
    expect(facts).toEqual([
      { kind: 'spend', key: 'draw_again', at: { kind: 'play', play: 0, charge: 0 } },
      { kind: 'card-served', card_id: 3 }
    ])
  })

  test('leaves both swapped cards unserved', () => {
    const open = openOffered(handRecord())
    const { record } = picked(open, 3)

    expect(activeId(record)).toBe(3)
    expect(laterIds(record)).toContain(1)
  })

  test('is refused for a card outside the offer', () => {
    const open = openOffered(handRecord())

    expect(picked(open, 6).record).toBe(open)
  })

  test('is refused once an offered card has left the later pool', () => {
    const open = openOffered(handRecord())
    const shrunk = { ...open, queue: [1, 2, 3, 5, 6] }

    expect(picked(shrunk, 2).record).toBe(shrunk)
  })

  test('is refused once the session has ended', () => {
    const open = openOffered(handRecord())
    const { record: ended } = stop(open)

    expect(picked(ended, 3)).toEqual({ record: ended, effects: [], facts: [] })
  })

  test('records the play after the answers before it', () => {
    const answered = { kind: 'answer', answer: { card_id: 9, passed: true } }
    const before = handRecord()
    const powerups = { ...before.powerups, history: [answered] }
    const open = openOffered({ ...before, powerups })
    const { record } = picked(open, 3)

    expect(record.powerups.history).toEqual([
      answered,
      { kind: 'hand-play', key: 'draw_again', card_id: 1, picked: 3 }
    ])
  })

  test('numbers a second play after the first', () => {
    const open = openOffered(handRecord({ charges: { draw_again: 2 }, played: ['draw_again'] }))
    const { facts } = picked(open, 3)

    expect(facts[0]).toEqual({
      kind: 'spend',
      key: 'draw_again',
      at: { kind: 'play', play: 1, charge: 0 }
    })
  })
})

describe('playPowerUp dismiss', () => {
  test('closes the offer and spends nothing', () => {
    const before = handRecord()
    const { record, facts } = dismissed(openOffered(before))

    expect(record.powerups.pending.open).toBe(false)
    expect(record.score).toEqual(before.score)
    expect(record.powerups.played).toEqual([])
    expect(facts).toEqual([])
  })

  test('opening, cancelling and reopening an offer records nothing', () => {
    const cancelled = dismissed(openOffered(handRecord())).record
    const reopened = played(cancelled).record

    expect(cancelled.powerups.history).toEqual([])
    expect(reopened.powerups.history).toEqual([])
  })

  test('a replay reopens the very same cards without a new roll', () => {
    const cancelled = dismissed(dealt(handRecord(), [0.99, 0.5, 0])).record
    const { record, effects } = played(cancelled)

    expect(effects).toEqual([])
    expect(record.powerups.pending).toEqual({ ...cancelled.powerups.pending, open: true })
  })

  test('a replay rolls afresh once the active card has changed', () => {
    const cancelled = dismissed(openOffered(handRecord())).record
    const moved = { ...cancelled, entries: [studyEntry(1)] }
    const { record, effects } = played(moved)

    expect(record).toBe(moved)
    expect(effects).toEqual([
      { kind: 'roll-power-up', key: 'draw_again', card_id: 2, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test('a replay rolls afresh once an offered card has left the later pool', () => {
    const cancelled = dismissed(openOffered(handRecord())).record
    const shrunk = { ...cancelled, queue: [1, 2, 3, 5, 6] }
    const { effects } = played(shrunk)

    expect(effects).toEqual([
      { kind: 'roll-power-up', key: 'draw_again', card_id: 1, count: DRAW_AGAIN_OFFERS }
    ])
  })

  test('changes nothing with no offer open', () => {
    const before = handRecord()

    expect(dismissed(before).record).toBe(before)
  })
})
