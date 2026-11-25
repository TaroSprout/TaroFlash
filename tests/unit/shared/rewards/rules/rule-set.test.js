import { describe, expect, test } from 'vite-plus/test'
import { ruleSet } from '@shared/rewards/rules/rule-set.ts'
import { E1, E2, E3, ev, finished, rated } from '../fixtures.js'

const X = 'session:x'
const Y = 'session:y'

function cardRule(seen = []) {
  return {
    key: 'study.card_passed',
    triggers: ['card.rated'],
    inputs: ['card.rated'],
    bucket: () => X,
    apply: (events) => {
      seen.push(events.map(({ id }) => id))

      return [{ occasion: 'session:s1:card:c1', amount: 7 }]
    }
  }
}

function finishRule(seen = []) {
  return {
    key: 'study.session_completion_bonus',
    triggers: ['session.finished'],
    inputs: ['card.rated', 'session.finished'],
    bucket: () => Y,
    apply: (events) => {
      seen.push(events.map(({ id }) => id))

      return [{ occasion: 'session:s1', amount: 9 }]
    }
  }
}

describe('ruleSet.bucketsFor', () => {
  test('lists the bucket of every rule that reads the event, in rule order', () => {
    const { bucketsFor } = ruleSet([cardRule(), finishRule()])

    expect(bucketsFor([ev(rated(E1, 'c1'))])).toEqual([X, Y])
  })

  test('skips rules that neither trigger on nor read the event type', () => {
    const { bucketsFor } = ruleSet([cardRule(), finishRule()])

    expect(bucketsFor([ev(finished(E1))])).toEqual([Y])
  })

  test('lists each bucket once across events', () => {
    const { bucketsFor } = ruleSet([cardRule(), finishRule()])
    const events = [ev(rated(E1, 'c1')), ev(rated(E2, 'c2')), ev(finished(E3))]

    expect(bucketsFor(events)).toEqual([X, Y])
  })

  test('is empty for no events or no rules', () => {
    expect(ruleSet([cardRule()]).bucketsFor([])).toEqual([])
    expect(ruleSet([]).bucketsFor([ev(rated(E1, 'c1'))])).toEqual([])
  })
})

describe('ruleSet.assignBuckets', () => {
  test('pairs the event with its buckets', () => {
    const { assignBuckets } = ruleSet([cardRule(), finishRule()])
    const event = ev(rated(E1, 'c1'))

    expect(assignBuckets(event)).toEqual({ event, buckets: [X, Y] })
  })
})

describe('ruleSet.payoutsFor', () => {
  test('runs only the rules the event triggers and stamps event id and rule key', () => {
    const { payoutsFor } = ruleSet([cardRule(), finishRule()])
    const event = ev(rated(E1, 'c1'))
    const history = { eventsByBucket: { [X]: [event] } }

    expect(payoutsFor({ history, event })).toEqual([
      { event_id: E1, rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 7 }
    ])
  })

  test('feeds a rule the events of its bucket filtered to its inputs', () => {
    const seen = []
    const { payoutsFor } = ruleSet([finishRule(seen)])
    const first = ev(rated(E1, 'c1'))
    const last = ev(finished(E2))
    const history = { eventsByBucket: { [Y]: [first, last] } }

    payoutsFor({ history, event: last })

    expect(seen).toEqual([[E1, E2]])
  })

  test('drops events in the bucket whose type is not a rule input', () => {
    const seen = []
    const { payoutsFor } = ruleSet([cardRule(seen)])
    const rate = ev(rated(E1, 'c1'))
    const history = { eventsByBucket: { [X]: [ev(finished(E2)), rate] } }

    payoutsFor({ history, event: rate })

    expect(seen).toEqual([[E1]])
  })

  test('is empty when no rule triggers on the event', () => {
    const { payoutsFor } = ruleSet([cardRule()])
    const event = ev(finished(E1))

    expect(payoutsFor({ history: { eventsByBucket: {} }, event })).toEqual([])
  })
})
