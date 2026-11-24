import { describe, expect, test } from 'vite-plus/test'
import { createEngine } from '@shared/rewards/internal/engine.ts'
import { EVENTS, isEvent } from '@shared/rewards/internal/registry/events.ts'
import { id } from '@shared/rewards/internal/registry/ids.ts'
import { key } from '@shared/rewards/internal/registry/keys.ts'
import { RULE_KEYS, STUDY_RULE_KEYS } from '@shared/rewards/internal/registry/rules.ts'
import { RULES } from '@shared/rewards/internal/rules/index.ts'

const { bucketsFor, evaluate } = createEngine(RULES)
import { wholePaperclips } from '@shared/rewards/internal/currency.ts'
import { firstPer } from '@shared/rewards/internal/selectors/first-per.ts'
import { firstPasses, isPass } from '@shared/rewards/internal/selectors/study.ts'

const SID = id('session', 's1')

function rated(
  cardId,
  rating,
  difficulty = 0,
  sessionId = 's1',
  eventId = `${cardId}-${rating}-${difficulty}`
) {
  return {
    id: eventId,
    type: 'card.rated',
    occurred_at: '2026-01-01T00:00:00Z',
    payload: {
      card_id: id('card', cardId),
      session_id: id('session', sessionId),
      rating,
      difficulty
    }
  }
}

function finished(sessionId = 's1') {
  return {
    id: `fin-${sessionId}`,
    type: 'session.finished',
    occurred_at: '2026-01-01T00:10:00Z',
    payload: { session_id: id('session', sessionId) }
  }
}

function bonusFor(events) {
  const fin = finished()
  const bucket = { [key('session', { session: SID })]: events }
  return evaluate(fin, bucket, []).filter((g) => g.rule_key === 'study.session_completion_bonus')
}

describe('key', () => {
  test('joins a session key', () => {
    expect(key('session', { session: id('session', 'abc') })).toBe('session:abc')
  })

  test('joins a cardPass key in shape order', () => {
    expect(key('cardPass', { session: id('session', 's'), card: id('card', 'c') })).toBe(
      'session:s:card:c'
    )
  })
})

describe('isEvent', () => {
  test('narrows by event type', () => {
    const isRated = isEvent('card.rated')
    expect(isRated(rated('c', 3))).toBe(true)
    expect(isRated(finished())).toBe(false)
  })
})

describe('wholePaperclips', () => {
  test.each([
    [0.99, 0],
    [1, 1000],
    [1.9, 1000],
    [2.5, 2000]
  ])('rounds %s down to %s thousandths', (clips, expected) => {
    expect(wholePaperclips(clips)).toBe(expected)
  })
})

describe('isPass / firstPasses', () => {
  test('only Again fails', () => {
    expect(isPass(rated('c', 1))).toBe(false)
    expect([2, 3, 4].every((r) => isPass(rated('c', r)))).toBe(true)
  })

  test('firstPasses keeps the first pass per card, skipping earlier fails', () => {
    const events = [rated('a', 1), rated('a', 3), rated('a', 4), rated('b', 1)]
    const result = firstPasses(events)
    expect(result.map((e) => [e.payload.card_id, e.payload.rating])).toEqual([['a', 3]])
  })
})

describe('firstPer', () => {
  const byCard = (e) => e.payload.card_id
  const gte3 = (e) => e.payload.rating >= 3

  test('returns the first matching event per key in input order', () => {
    const events = [rated('b', 4), rated('a', 3), rated('b', 3, 0, 's1', 'later')]
    expect(firstPer(events, 'card.rated', byCard, gte3).map((e) => e.id)).toEqual([
      'b-4-0',
      'a-3-0'
    ])
  })

  test('an earlier non-matching event does not block a later match', () => {
    const events = [rated('a', 1), rated('a', 4)]
    const [first] = firstPer(events, 'card.rated', byCard, gte3)
    expect(first.payload.rating).toBe(4)
  })

  test('ignores other event types', () => {
    expect(firstPer([finished()], 'card.rated', byCard, () => true)).toEqual([])
  })
})

describe('card-passed rule', () => {
  const cardPass = (events, current) =>
    evaluate(current, { [key('session', { session: SID })]: events }, []).filter(
      (g) => g.rule_key === 'study.card_passed'
    )

  test('first pass earns 200 thousandths on the exact occasion', () => {
    const e = rated('c1', 3)
    expect(cardPass([], e)).toEqual([
      { rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }
    ])
  })

  test.each([2, 3, 4])('rating %s counts as a pass', (rating) => {
    expect(cardPass([], rated('c1', rating))).toHaveLength(1)
  })

  test('an Again earns nothing', () => {
    expect(cardPass([], rated('c1', 1))).toEqual([])
  })

  test('a fail after a pass keeps the earlier grant', () => {
    const pass = rated('c1', 3)
    const fail = rated('c1', 1)
    const grants = cardPass([pass], fail)
    expect(grants.map((g) => g.occasion)).toEqual(['session:s1:card:c1'])
  })

  test('fail first then pass pays once, on the pass', () => {
    const fail = rated('c1', 1)
    const pass = rated('c1', 4)
    expect(cardPass([fail], fail)).toEqual([])
    const grants = cardPass([fail], pass)
    expect(grants).toHaveLength(1)
    expect(grants[0].amount).toBe(200)
  })
})

describe('session-bonus rule', () => {
  test('sums (max(d,1)-1)/9 over first passes, scaled by 0.2, as whole clips', () => {
    const events = Array.from({ length: 5 }, (_, i) => rated(`c${i}`, 3, 10))
    expect(bonusFor(events)).toEqual([
      { rule_key: 'study.session_completion_bonus', occasion: 'session:s1', amount: 1000 }
    ])
  })

  test('floors to whole clips', () => {
    const events = Array.from({ length: 12 }, (_, i) => rated(`c${i}`, 3, 10))
    expect(bonusFor(events)[0].amount).toBe(2000)
  })

  test('uses each card difficulty from its first pass, not a later rating', () => {
    const events = [
      rated('a', 1, 10),
      ...Array.from({ length: 4 }, (_, i) => rated(`c${i}`, 3, 10)),
      rated('a', 3, 10, 's1', 'a-pass'),
      rated('a', 3, 1, 's1', 'a-later-pass')
    ]
    expect(bonusFor(events)[0].amount).toBe(1000)
  })

  test('a brand-new card (difficulty 0) adds nothing', () => {
    const events = Array.from({ length: 5 }, (_, i) => rated(`c${i}`, 3, 0))
    expect(bonusFor(events)).toEqual([])
  })

  test('a finished session with no passing card earns nothing', () => {
    expect(bonusFor([rated('a', 1, 10), rated('b', 1, 10)])).toEqual([])
    expect(bonusFor([])).toEqual([])
  })

  test('a bonus that floors to 0 yields no grant', () => {
    expect(bonusFor([rated('a', 3, 10)])).toEqual([])
  })

  test('15 cards at difficulty 4 land exactly on one whole clip', () => {
    const events = Array.from({ length: 15 }, (_, i) => rated(`c${i}`, 3, 4))
    expect(bonusFor(events)).toEqual([
      { rule_key: 'study.session_completion_bonus', occasion: 'session:s1', amount: 1000 }
    ])
  })

  test('15 cards just under difficulty 4 stay below the clip boundary', () => {
    const events = Array.from({ length: 15 }, (_, i) => rated(`c${i}`, 3, 3.9999))
    expect(bonusFor(events)).toEqual([])
  })

  test('float4 difficulties from a Postgres real column pay on the boundary', () => {
    const events = Array.from({ length: 9 }, (_, i) => rated(`c${i}`, 3, Math.fround(6)))
    expect(bonusFor(events)[0].amount).toBe(1000)
  })
})

describe('engine', () => {
  const bucketKey = key('session', { session: SID })

  test('stamps rule_key from the rule on every award', () => {
    const events = Array.from({ length: 5 }, (_, i) => rated(`c${i}`, 3, 10))
    const grants = evaluate(finished(), { [bucketKey]: events }, [])
    expect(grants.map((g) => g.rule_key)).toEqual(['study.session_completion_bonus'])
    const cardGrants = evaluate(events[0], { [bucketKey]: [] }, [])
    expect(cardGrants.map((g) => g.rule_key)).toEqual(['study.card_passed'])
  })

  test('drops a grant already paid, matched on rule_key and occasion', () => {
    const e = rated('c1', 3)
    const paid = [
      { rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200, event_id: 'x' }
    ]
    expect(evaluate(e, {}, paid)).toEqual([])
  })

  test('a paid grant under another rule_key does not suppress', () => {
    const e = rated('c1', 3)
    const paid = [
      {
        rule_key: 'study.session_completion_bonus',
        occasion: 'session:s1:card:c1',
        amount: 200,
        event_id: 'x'
      }
    ]
    expect(evaluate(e, {}, paid)).toHaveLength(1)
  })

  test('adds the current event to its bucket when missing and does not duplicate it', () => {
    const e = rated('c1', 3)
    expect(evaluate(e, {}, [])).toHaveLength(1)
    const perEvent = createEngine([
      {
        key: 'study.card_passed',
        triggers: ['card.rated'],
        inputs: ['card.rated'],
        bucket: () => bucketKey,
        apply: (events) => events.map((ev) => ({ occasion: `${bucketKey}:${ev.id}`, amount: 1 }))
      }
    ])
    expect(perEvent.evaluate(e, {}, [])).toHaveLength(1)
    expect(perEvent.evaluate(e, { [bucketKey]: [e] }, [])).toHaveLength(1)
  })

  test('bucketsFor returns the bucket and merges duplicates across rules', () => {
    expect(bucketsFor(rated('c1', 3))).toEqual([bucketKey])
    expect(bucketsFor(finished())).toEqual([bucketKey])
  })

  test('createEngine returns distinct buckets from several rules in rule order', () => {
    const stub = (bucket) => ({
      key: 'study.card_passed',
      triggers: ['card.rated'],
      inputs: ['card.rated'],
      bucket: () => bucket,
      apply: () => []
    })
    const engine = createEngine([stub('session:x'), stub('session:y')])
    expect(engine.bucketsFor(rated('c1', 3))).toEqual(['session:x', 'session:y'])
  })
})

describe('registries', () => {
  test('RULES covers exactly RULE_KEYS', () => {
    const byName = (a, b) => a.localeCompare(b)
    expect(RULES.map((r) => r.key).sort(byName)).toEqual([...RULE_KEYS].sort(byName))
  })

  test('STUDY_RULE_KEYS names study rules that RULES registers', () => {
    const byName = (a, b) => a.localeCompare(b)
    const registered = RULES.map((r) => r.key)

    expect([...STUDY_RULE_KEYS].sort(byName)).toEqual(
      registered.filter((k) => k.startsWith('study.')).sort(byName)
    )
  })

  test('EVENTS lists the study event types', () => {
    expect(Object.keys(EVENTS).sort()).toEqual(['card.rated', 'session.finished'])
  })
})
