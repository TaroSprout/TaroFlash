import { describe, test, expect } from 'vite-plus/test'
import {
  closeConfirmed,
  drop,
  holdExpired,
  restore,
  seed,
  start,
  stop,
  SUMMARY_HOLD_MS
} from '@/composables/study-session/session-record'
import { startPowerUps } from '@shared/powerups'
import { answerRound } from '@/composables/study-session/round'
import { roundLoot } from '@/composables/study-session/round-loot'
import { startScore } from '@/composables/study-session/round-score'
import { outcomeOf } from '@/composables/study-session/session-outcome'
import { DEALT_CARD, liveSession, testRound } from '@tests/fixtures/study-session'

const SESSION = { session_id: 's1', deck_ids: [1], sides: {}, closed: false }

const DEALT = DEALT_CARD

const DEALT_IDS = Array.from({ length: 10 }, (_, index) => index + 1)

const ALL_DEALT = Object.fromEntries(DEALT_IDS.map((id) => [id, DEALT]))

const TARGET = 250

const FLUSH = { kind: 'flush', deck_ids: [1] }
const CLOSE = { kind: 'close', session_id: 's1' }
const HOLD = { kind: 'hold', ms: SUMMARY_HOLD_MS }
const RECORD_ROUND = expect.objectContaining({ kind: 'record-round', session_id: 's1' })

function entry(card_id, save = 'saved', { passed = true, difficulty = 1 } = {}) {
  return { card_id, result: { card_id, passed }, review: { difficulty }, save }
}

function roundFrom(entries, { target = TARGET, powerups = null } = {}) {
  const unscored = testRound({ dealt: ALL_DEALT, powerups, target })

  return entries.reduce(
    (running, { card_id, result }) =>
      answerRound(running, { card_id, passed: result.passed }).round,
    unscored
  )
}

function record(phase, queue, entries = [], options = {}) {
  return { ...SESSION, queue, phase, entries, round: roundFrom(entries, options) }
}

const UNPLAYED = roundFrom([])

const NO_POWER_UPS = { equipped: [], charges: {} }

function passingEntries(count) {
  return Array.from({ length: count }, (_, index) => entry(index + 1))
}

const banked = (key) => (clips) => ({ kind: 'bank-score', key, clips })
const cleared = banked('study.round_cleared')
const ladder = banked('study.score_ladder')
const sweep = banked('study.clean_sweep')
const lastCard = banked('study.last_card')
const synergy = banked('study.synergy')
const served = (card_id) => ({ kind: 'card-served', card_id })
const spend = (key) => ({ kind: 'spend', key, at: { kind: 'finish' } })
const looted = (key, index) => ({ kind: 'grant-loot', key, index })

const CLEARED_ROUND = testRound({ score: { points: 1, fortune: 1 }, target: 1 })
const PLAYED_OUT = { played_out: true }
const [DROP] = roundLoot('s1', CLEARED_ROUND, PLAYED_OUT)
const [BOSS_DROP_0, BOSS_DROP_1] = roundLoot('s1', { ...CLEARED_ROUND, boss: true }, PLAYED_OUT)
const LOOT = looted(DROP, 0)

const BEGINNERS_LUCK_ON_1 = { card_id: 1, key: 'beginners_luck' }

function firedRecord(phase, firings, points = 0) {
  const score = { ...startScore(), points }
  const powerups = { ...startPowerUps(['beginners_luck', 'steady_hand'], {}), firings }
  const from = record(phase, [1, 2], [entry(1)])

  return { ...from, round: { ...from.round, score, powerups } }
}

describe('seed', () => {
  test('a queue with cards lands on the cover with no effects, serving the first card', () => {
    expect(seed({ ...SESSION, round: UNPLAYED, queue: [1, 2] })).toEqual({
      record: record('cover', [1, 2]),
      effects: [],
      facts: [served(1)]
    })
  })

  test('carries the rolled sides it is given', () => {
    const seeded = seed({ ...SESSION, round: UNPLAYED, queue: [1, 2], sides: { 2: 'back' } })

    expect(seeded.record.sides).toEqual({ 2: 'back' })
  })
})

describe('restore', () => {
  const CASES = {
    'mid-session lands on the cover and banks nothing yet': {
      input: { queue: [1, 2, 3, 4, 5, 6], entries: passingEntries(5), completed: false },
      phase: 'cover',
      effects: [],
      facts: [served(6)]
    },
    'completed lands on the summary without re-banking the score, then flushes and closes': {
      input: {
        queue: [1, 2, 3, 4, 5, 6],
        entries: passingEntries(5),
        round: roundFrom(passingEntries(5)),
        completed: true
      },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    },
    'completed and confirmed closed banks nothing and flushes without closing again': {
      input: {
        queue: [1],
        entries: passingEntries(5),
        round: roundFrom(passingEntries(5)),
        completed: true,
        closed: true
      },
      phase: 'summary',
      effects: [FLUSH],
      facts: []
    },
    'completed below one whole clip banks nothing': {
      input: {
        queue: [1],
        entries: passingEntries(4),
        round: roundFrom(passingEntries(4)),
        completed: true
      },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    },
    'nothing left but not completed finishes the round live': {
      input: {
        queue: [1],
        entries: [entry(1)],
        round: roundFrom([entry(1)]),
        completed: false
      },
      phase: 'summary',
      effects: [RECORD_ROUND, FLUSH, CLOSE],
      facts: [cleared(10), sweep(10), LOOT]
    },
    'completed with no passes banks nothing': {
      input: { queue: [1], entries: [], completed: true },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    }
  }

  test.each(Object.keys(CASES))('%s', (name) => {
    const { input, phase, effects, facts } = CASES[name]
    const restored = restore({ ...SESSION, round: UNPLAYED, ...input })

    expect(restored.record.phase).toBe(phase)
    expect(restored.effects).toEqual(effects)
    expect(restored.facts).toEqual(facts)
  })

  test('fails entries that never confirmed and never serves them again', () => {
    const entries = [entry(1, 'pending'), entry(2, 'failed'), entry(3, 'saved')]
    const input = { ...SESSION, round: UNPLAYED, queue: [1, 2, 3, 4, 5], entries, completed: false }

    const restored = restore(input)

    expect(restored.record.entries.map((e) => e.save)).toEqual(['failed', 'failed', 'saved'])
    expect(restored.record.queue).toEqual([1, 2, 3, 4, 5])
    expect(restored.record.phase).toBe('cover')
    expect(restored.facts).toEqual([served(4)])
  })

  test('with every card graded, ends the session rather than serve an unconfirmed one', () => {
    const entries = [entry(1, 'pending'), entry(2, 'saved')]

    const restored = restore({
      ...SESSION,
      round: UNPLAYED,
      queue: [1, 2],
      entries,
      completed: false
    })

    expect(restored.record.queue).toEqual([1, 2])
    expect(restored.record.phase).toBe('summary')
    expect(restored.facts).toEqual([])
  })

  test('a completed restore keeps unconfirmed entries in place', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]
    const round = roundFrom(entries)
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, round, completed: true }

    const restored = restore(input)

    expect(restored.record.queue).toEqual([1, 2, 3, 4, 5])
    expect(restored.record.entries.at(-1).save).toBe('failed')
    expect(restored.effects).toEqual([FLUSH, CLOSE])
    expect(restored.facts).toEqual([])
  })

  test('keeps the round it is given', () => {
    const round = roundFrom([entry(1)], { powerups: startPowerUps(['steady_hand'], {}) })
    const input = { ...SESSION, queue: [1, 2], entries: [entry(1)], completed: false }

    expect(restore({ ...input, round }).record.round).toBe(round)
  })

  test('keeps reviewed cards no longer in the queue', () => {
    const entries = [...passingEntries(4), entry(5, 'saved')]
    const round = roundFrom(entries)
    const input = { ...SESSION, queue: [1, 2], entries, round, completed: true }

    const restored = restore(input)

    expect(restored.record.entries).toHaveLength(5)
    expect(restored.effects).toEqual([FLUSH, CLOSE])
    expect(restored.facts).toEqual([])
  })
})

describe('closeConfirmed', () => {
  test('marks the session closed', () => {
    const from = record('summary', [1])
    const closed = closeConfirmed(from, from.session_id)

    expect(closed).toEqual({
      record: { ...record('summary', [1]), closed: true },
      effects: [],
      facts: []
    })
  })

  test('is a no-op once closed', () => {
    const from = { ...record('summary', [1]), closed: true }

    expect(closeConfirmed(from, from.session_id)).toEqual({ record: from, effects: [], facts: [] })
  })

  test('ignores a reply for another session', () => {
    const from = record('summary', [1])

    expect(closeConfirmed(from, 'earlier-round')).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('start', () => {
  const EXPECTED = { cover: 'studying', studying: 'studying', ending: 'ending', summary: 'summary' }

  test.each(Object.keys(EXPECTED))('from %s', (phase) => {
    const started = start(record(phase, [1]), NO_POWER_UPS)

    expect(started.record.phase).toBe(EXPECTED[phase])
    expect(started.effects).toEqual([])
    expect(started.facts).toEqual(phase === 'cover' ? [{ kind: 'study-started', card_id: 1 }] : [])
  })

  test('locks the loadout it is given onto the record', () => {
    const equipped = ['beginners_luck', 'steady_hand']
    const started = start(record('cover', [1]), { equipped, charges: {} })

    expect(started.record.round.powerups.equipped).toEqual(['beginners_luck', 'steady_hand'])
  })

  test('a second start keeps the loadout locked by the first', () => {
    const first = start(record('cover', [1]), { equipped: ['beginners_luck'], charges: {} })
    const second = start(first.record, { equipped: ['steady_hand'], charges: {} })

    expect(second.record).toBe(first.record)
    expect(second.record.round.powerups.equipped).toEqual(['beginners_luck'])
  })
})

describe('stop', () => {
  test('with nothing pending goes straight to the summary', () => {
    const stopped = stop(record('studying', [1, 2], [entry(1)]))

    expect(stopped.record.phase).toBe('summary')
    expect(stopped.effects).toEqual([RECORD_ROUND, FLUSH, CLOSE])
  })

  test('banks the clear once on reaching the summary with the score on the target', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5, 6], passingEntries(5)))

    expect(stopped.facts).toEqual([cleared(10), LOOT])
  })

  test('banks the clear, then the overshoot step, for a higher score', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5, 6, 7], passingEntries(6)))

    expect(stopped.facts).toEqual([cleared(10), ladder(2), LOOT])
  })

  test('pays no last card when stopped right after the pass that crossed the target', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5, 6], passingEntries(5)))

    expect(stopped.facts).not.toContainEqual(lastCard(5))
  })

  test('banks only the below-target step for a missed round', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5], passingEntries(4)))

    expect(stopped.facts).toEqual([ladder(6)])
  })

  test('banks nothing below the first ladder step', () => {
    const stopped = stop(record('studying', [1, 2, 3], passingEntries(1)))

    expect(stopped.facts).toEqual([])
  })

  test('holding for a pending save banks the score on entering the hold', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]

    expect(stop(record('studying', [1, 2, 3, 4, 5, 6], entries)).facts).toEqual([cleared(10), LOOT])
  })

  test('with a save pending holds in the ending phase', () => {
    const stopped = stop(record('studying', [1, 2], [entry(1, 'pending')]))

    expect(stopped.record.phase).toBe('ending')
    expect(stopped.effects).toEqual([RECORD_ROUND, HOLD])
  })

  test.each(['cover', 'ending', 'summary'])('is a no-op from %s', (phase) => {
    const from = record(phase, [1, 2], [entry(1, 'pending')])

    expect(stop(from)).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('spending charges on reaching the summary', () => {
  test('spends the fired power-ups even with no whole clip banked', () => {
    expect(stop(firedRecord('studying', [BEGINNERS_LUCK_ON_1])).facts).toEqual([
      spend('beginners_luck')
    ])
  })

  test('spends a power-up that fired on several cards once', () => {
    const firings = [BEGINNERS_LUCK_ON_1, { card_id: 2, key: 'beginners_luck' }]

    expect(stop(firedRecord('studying', firings)).facts).toEqual([spend('beginners_luck')])
  })

  test('spends nothing when the only learning card was failed', () => {
    const powerups = startPowerUps(['beginners_luck'], {})
    const from = record('studying', [1, 2], [], { powerups })
    const dealt = { ...from.round.dealt, 1: { ...DEALT_CARD, before_interval: 0 } }
    const { round } = answerRound({ ...from.round, dealt }, { card_id: 1, passed: false })

    expect(stop({ ...from, round }).facts).toEqual([])
  })

  test('banks the score and spends the fired power-ups side by side', () => {
    expect(stop(firedRecord('studying', [BEGINNERS_LUCK_ON_1], TARGET)).facts).toEqual([
      cleared(10),
      spend('beginners_luck'),
      LOOT
    ])
  })

  test('spends nothing when no power-up fired', () => {
    expect(stop(firedRecord('studying', [], TARGET)).facts).toEqual([cleared(10), LOOT])
  })

  test('with both equipped, spends only the one that fired', () => {
    const facts = stop(firedRecord('studying', [BEGINNERS_LUCK_ON_1])).facts

    expect(facts.filter((fact) => fact.kind === 'spend')).toEqual([spend('beginners_luck')])
  })

  test('with both fired, spends both in the order they first fired', () => {
    const firings = [{ card_id: 1, key: 'steady_hand' }, BEGINNERS_LUCK_ON_1]

    expect(stop(firedRecord('studying', firings)).facts).toEqual([
      synergy(2),
      spend('steady_hand'),
      spend('beginners_luck')
    ])
  })

  test('a restored summary emits no bank or spend facts', () => {
    const { round } = firedRecord('summary', [BEGINNERS_LUCK_ON_1], TARGET)
    const input = { ...SESSION, queue: [1], entries: [], round, completed: true }

    expect(restore({ ...input }).facts).toEqual([])
  })

  test('a mid-session restore spends once, live, when it finishes', () => {
    const { round } = firedRecord('cover', [BEGINNERS_LUCK_ON_1])
    const input = { ...SESSION, queue: [1, 2], entries: [entry(1)], round }

    const restored = restore({ ...input, completed: false })
    const started = start(restored.record, NO_POWER_UPS)
    const stopped = stop(started.record)

    expect(restored.facts).toEqual([served(2)])
    expect(stopped.facts).toEqual([spend('beginners_luck')])
  })
})

describe('granting loot on reaching the summary', () => {
  test('a cleared round grants one drop after the bank facts', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5, 6], passingEntries(5)))

    expect(stopped.facts.filter((fact) => fact.kind === 'grant-loot')).toEqual([LOOT])
  })

  test('a cleared boss round grants two drops', () => {
    const from = record('studying', [1, 2, 3, 4, 5, 6], passingEntries(5))
    const boss = { ...from, round: { ...from.round, boss: true } }

    expect(stop(boss).facts.filter((fact) => fact.kind === 'grant-loot')).toEqual([
      looted(BOSS_DROP_0, 0),
      looted(BOSS_DROP_1, 1)
    ])
  })

  test('a failed round grants nothing', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5], passingEntries(4)))

    expect(stopped.facts.filter((fact) => fact.kind === 'grant-loot')).toEqual([])
  })

  test('a restored summary grants nothing', () => {
    const { round } = record('summary', [1], passingEntries(5))
    const input = { ...SESSION, queue: [1], entries: [], round, completed: true }

    expect(restore(input).facts).toEqual([])
  })
})

describe('holdExpired', () => {
  test('fails every pending save, notifying each, then ends the session', () => {
    const entries = [entry(1, 'pending'), entry(2, 'saved'), entry(3, 'pending')]

    const expired = holdExpired(record('ending', [1, 2, 3], entries))

    expect(expired.record.phase).toBe('summary')
    expect(expired.record.entries.map((e) => e.save)).toEqual(['failed', 'saved', 'failed'])
    expect(expired.effects).toEqual([
      { kind: 'notify-save-failed', card_id: 1 },
      { kind: 'notify-save-failed', card_id: 3 },
      FLUSH,
      CLOSE
    ])
  })

  test('banks nothing again, the hold having banked on entry', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]

    expect(holdExpired(record('ending', [1, 2, 3, 4, 5], entries)).facts).toEqual([])
  })

  test.each(['cover', 'studying', 'summary'])('is a no-op from %s', (phase) => {
    const from = record(phase, [1], [entry(1, 'pending')])

    expect(holdExpired(from)).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('drop', () => {
  test('removes the card from the queue but keeps its entry', () => {
    const next = drop(record('studying', [1, 2, 3], [entry(1)]), 1)

    expect(next.record.queue).toEqual([2, 3])
    expect(next.record.entries).toEqual([entry(1)])
    expect(next.effects).toEqual([])
    expect(next.facts).toEqual([])
  })

  test('dropping the active card serves the next one', () => {
    const next = drop(record('studying', [1, 2]), 1)

    expect(next).toEqual({
      record: record('studying', [2]),
      effects: [],
      facts: [served(2)]
    })
  })

  test('dropping the last unreviewed active card finishes the session', () => {
    const next = drop(record('studying', [1, 2], [entry(1)]), 2)

    expect(next.record.phase).toBe('summary')
    expect(next.effects).toEqual([RECORD_ROUND, FLUSH, CLOSE])
    expect(next.facts).toEqual([cleared(10), sweep(10), LOOT])
  })

  test('pays the last card when the dropped card was all that followed the crossing pass', () => {
    const next = drop(record('studying', [1, 2, 3, 4, 5, 6], passingEntries(5)), 6)

    expect(next.facts).toEqual([cleared(10), sweep(10), lastCard(5), LOOT])
  })

  test('pays no last card when another card was answered after the crossing pass', () => {
    const next = drop(record('studying', [1, 2, 3, 4, 5, 6, 7], passingEntries(6)), 7)

    expect(next.facts).toEqual([cleared(10), sweep(10), ladder(2), LOOT])
  })

  test('dropping the only card on the cover finishes the session', () => {
    const next = drop(record('cover', [1]), 1)

    expect(next.record.phase).toBe('summary')
    expect(next.effects).toEqual([FLUSH, CLOSE])
  })

  test('dropping the active card while ending does not finish again', () => {
    const next = drop(record('ending', [1, 2], [entry(1, 'pending')]), 2)

    expect(next).toEqual({
      record: record('ending', [1], [entry(1, 'pending')]),
      effects: [],
      facts: []
    })
  })

  test('dropping the last unserved card after a stop keeps the round stopped', () => {
    const { record: stopped } = stop(record('studying', [1, 2], [entry(1)], { target: 1000 }))
    const next = drop(stopped, 2)

    expect(next.record.round.ending).toEqual({ played_out: false })
    expect(outcomeOf(next.record).bonuses).not.toContainEqual({
      key: 'study.clean_sweep',
      clips: 10
    })
  })

  test('dropping the stopped-on card from the summary does not end it twice', () => {
    const next = drop(record('summary', [1, 2], [entry(1)]), 2)

    expect(next).toEqual({
      record: record('summary', [1], [entry(1)]),
      effects: [],
      facts: []
    })
  })

  test('a card outside the queue is a no-op', () => {
    const from = record('studying', [1])

    expect(drop(from, 9)).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('round', () => {
  const roundOf = (transition) =>
    transition.effects.find((effect) => effect.kind === 'record-round')

  test('finishing records the round alongside banking the score', () => {
    const from = record('studying', [1, 2, 3, 4], passingEntries(3), { target: 75 })

    const stopped = stop(from)

    expect(stopped.facts).toEqual([cleared(10), ladder(10), LOOT])
    expect(roundOf(stopped)).toMatchObject({
      session_id: 's1',
      round: { target: 75, cleared: true }
    })
    expect(roundOf(stopped).round.score).toBeCloseTo(150)
  })

  test('finishing pays and records exactly the outcome the record then reads', () => {
    const from = record('studying', [1, 2, 3, 4, 5, 6], passingEntries(5))
    const powerups = { ...startPowerUps(['beginners_luck'], {}), firings: [BEGINNERS_LUCK_ON_1] }
    const finished = stop({ ...from, round: { ...from.round, powerups } })
    const outcome = outcomeOf(finished.record)

    expect(outcome.spends).toHaveLength(1)
    expect(finished.facts).toEqual([
      ...outcome.bonuses.map(({ key, clips }) => banked(key)(clips)),
      ...outcome.spends.map(({ key }) => spend(key)),
      ...outcome.loot.map((key, index) => looted(key, index))
    ])
    expect(roundOf(finished).round).toEqual(outcome.result)
  })

  test('a finish with nothing passed still records the round, failed', () => {
    const entries = [entry(1, 'saved', { passed: false })]

    const stopped = stop(record('studying', [1, 2], entries))

    expect(roundOf(stopped).round).toEqual({
      target: 250,
      score: 0,
      cleared: false
    })
  })

  test('holding for a pending save records the round once, on entering the hold', () => {
    const from = record('studying', [1, 2], [entry(1, 'pending')])

    const stopped = stop(from)
    const expired = holdExpired(stopped.record)

    expect(stopped.effects.filter((effect) => effect.kind === 'record-round')).toHaveLength(1)
    expect(roundOf(expired)).toBeUndefined()
  })

  test('stopping before any answer records no round', () => {
    expect(roundOf(stop(record('studying', [1, 2])))).toBeUndefined()
  })

  test('dropping the last card before any answer records no round', () => {
    expect(roundOf(drop(record('studying', [1]), 1))).toBeUndefined()
  })
})

describe('start with power-ups', () => {
  test('keeps the power-ups already on the record', () => {
    const { record } = liveSession({ phase: 'cover' })
    const played = [{ key: 'draw_again', card_id: 1, picked: 2 }]
    const powerups = { ...startPowerUps([], { draw_again: 2 }), played }
    const cover = { ...record, round: { ...record.round, powerups } }
    const charges = { draw_again: 5 }

    expect(start(cover, { equipped: [], charges }).record.round.powerups).toBe(powerups)
  })

  test('opens fresh power-ups from the charges owned at start', () => {
    const { record } = liveSession({ phase: 'cover' })
    const charges = { draw_again: 2 }

    expect(start(record, { equipped: [], charges }).record.round.powerups).toEqual(
      startPowerUps([], { draw_again: 2 })
    )
  })
})
