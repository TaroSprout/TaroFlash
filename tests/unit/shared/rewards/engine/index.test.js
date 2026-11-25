import { describe, expect, test } from 'vite-plus/test'
import { applyBatch, bucketsFor } from '@shared/rewards'
import { parseBatch } from '@shared/rewards/contract/request.ts'
import { E1, E2, E3, E4, E5, E6, ev, finished, rated } from '../fixtures.js'

const EMPTY_ROWS = { events: [], payouts: [] }

describe('bucketsFor', () => {
  test('lists the session bucket once across both study event types', () => {
    const events = [ev(rated(E1, 'c1')), ev(finished(E2))]

    expect(bucketsFor(events)).toEqual(['session:s1'])
  })

  test('lists each session bucket once', () => {
    const events = [ev(rated(E1, 'c1')), ev(rated(E2, 'c2')), ev(finished(E3, 's2'))]

    expect(bucketsFor(events).sort()).toEqual(['session:s1', 'session:s2'])
  })

  test('is empty for no events', () => {
    expect(bucketsFor([])).toEqual([])
  })
})

describe('applyBatch with the study rules', () => {
  test('pays 200 for a first pass, attributed to its event', () => {
    const result = applyBatch(EMPTY_ROWS, { events: [ev(rated(E1, 'c1'))], skipped: [] })

    expect(result.newPayouts).toEqual([
      { event_id: E1, rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }
    ])
  })

  test('pays the session bonus on the finishing event once cards were passed', () => {
    const events = [
      ev(rated(E1, 'c1', 's1', 3, 10)),
      ev(rated(E2, 'c2', 's1', 3, 10)),
      ev(rated(E3, 'c3', 's1', 3, 10)),
      ev(rated(E4, 'c4', 's1', 3, 10)),
      ev(rated(E5, 'c5', 's1', 3, 10)),
      ev(finished(E6))
    ]
    const result = applyBatch(EMPTY_ROWS, { events, skipped: [] })
    const bonus = result.newPayouts.filter(
      ({ rule_key }) => rule_key === 'study.session_completion_bonus'
    )

    expect(bonus).toEqual([
      {
        event_id: E6,
        rule_key: 'study.session_completion_bonus',
        occasion: 'session:s1',
        amount: 1000
      }
    ])
    expect(result.newPayouts).toHaveLength(6)
  })

  test('counts passes from earlier batches toward the session bonus', () => {
    const rows = {
      events: [rated(E1, 'c1', 's1', 3, 10), rated(E2, 'c2', 's1', 3, 10)],
      payouts: []
    }
    const more = [
      ev(rated(E3, 'c3', 's1', 3, 10)),
      ev(rated(E4, 'c4', 's1', 3, 10)),
      ev(rated(E5, 'c5', 's1', 3, 10)),
      ev(finished(E6))
    ]
    const result = applyBatch(rows, { events: more, skipped: [] })
    const bonus = result.newPayouts.find(
      ({ rule_key }) => rule_key === 'study.session_completion_bonus'
    )

    expect(bonus.amount).toBe(1000)
  })

  test('treats the same event id in two letter cases as a duplicate and plans one copy', () => {
    const batch = parseBatch({
      events: [rated(E1.toUpperCase(), 'c1'), rated(E1, 'c2')]
    })
    const result = applyBatch(EMPTY_ROWS, batch)

    expect(result.duplicates).toEqual([E1])
    expect(result.newPayouts).toEqual([
      { event_id: E1, rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }
    ])
  })
})
