import { assertEquals } from '@std/assert'
import { planBatch, sentBuckets } from './batch.ts'

const E1 = '11111111-1111-4111-8111-111111111111'
const E2 = '22222222-2222-4222-8222-222222222222'
const E3 = '33333333-3333-4333-8333-333333333333'
const E4 = '44444444-4444-4444-8444-444444444444'
const AT = '2026-01-01T00:00:00Z'

function rated(id: string, card: string, session = 's1', rating = 3) {
  return {
    id,
    type: 'card.rated',
    occurred_at: AT,
    payload: { card_id: card, session_id: session, rating, difficulty: 5 }
  }
}

function finished(id: string, session = 's1') {
  return { id, type: 'session.finished', occurred_at: AT, payload: { session_id: session } }
}

const EMPTY = { events: [], paid: [] }

Deno.test('sentBuckets lists each bucket once and ignores unrecognised events', () => {
  const sent = [
    rated(E1, 'c1'),
    rated(E2, 'c2'),
    finished(E3, 's2'),
    { id: E4, type: 'bogus', occurred_at: AT, payload: {} }
  ]

  assertEquals(sentBuckets(sent).sort(), ['session:s1', 'session:s2'])
})

Deno.test('planBatch keeps the sent order and tags each event with its buckets', () => {
  const plan = planBatch([rated(E2, 'c2'), rated(E1, 'c1')], EMPTY)

  assertEquals(
    plan.events.map(({ id }) => id),
    [E2, E1]
  )
  assertEquals<readonly string[]>(plan.events[0].buckets, ['session:s1'])
})

Deno.test('planBatch grants a first pass, attributing the grant to its event', () => {
  const plan = planBatch([rated(E1, 'c1')], EMPTY)

  assertEquals(plan.grants, [
    {
      rule_key: 'study.card_passed',
      occasion: 'session:s1:card:c1',
      amount: 200,
      event_id: E1
    }
  ])
  assertEquals(plan.skipped, [])
})

Deno.test('planBatch pays a card once across a batch, on its first passing rating', () => {
  const plan = planBatch([rated(E1, 'c1'), rated(E2, 'c1')], EMPTY)

  assertEquals(
    plan.grants.map(({ event_id }) => event_id),
    [E1]
  )
})

Deno.test('planBatch skips an unrecognised event without planning or granting it', () => {
  const bogus = { id: E1, type: 'bogus', occurred_at: AT, payload: {} }
  const plan = planBatch([bogus, rated(E2, 'c1')], EMPTY)

  assertEquals(plan.skipped, [E1])
  assertEquals(
    plan.events.map(({ id }) => id),
    [E2]
  )
})

Deno.test('planBatch plans an already-recorded event but grants nothing for it', () => {
  const loaded = {
    events: [{ ...rated(E1, 'c1'), buckets: ['session:s1'] }],
    paid: []
  } as unknown as Parameters<typeof planBatch>[1]
  const plan = planBatch([rated(E1, 'c1')], loaded)

  assertEquals(
    plan.events.map(({ id }) => id),
    [E1]
  )
  assertEquals(plan.grants, [])
})

Deno.test('planBatch does not repay an occasion the ledger already holds', () => {
  const loaded = {
    events: [],
    paid: [
      { event_id: E3, rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }
    ]
  } as unknown as Parameters<typeof planBatch>[1]
  const plan = planBatch([rated(E1, 'c1')], loaded)

  assertEquals(plan.grants, [])
})

Deno.test('planBatch pays the session bonus when the session finishes after hard cards', () => {
  const ids = [E1, E2, E3, E4, '55555555-5555-4555-8555-555555555555']
  const hard = ids.map((id, i) => {
    const card = rated(id, `c${i}`)

    return { ...card, payload: { ...card.payload, difficulty: 10 } }
  })
  const done = finished('66666666-6666-4666-8666-666666666666')
  const plan = planBatch([...hard, done], EMPTY)

  const bonus = plan.grants.find(({ rule_key }) => rule_key === 'study.session_completion_bonus')

  assertEquals(bonus?.event_id, done.id)
  assertEquals(bonus?.occasion, 'session:s1')
  assertEquals(bonus?.amount, 1000)
})
