import { assertEquals } from '@std/assert'
import type { SupabaseClient } from '@supabase/supabase-js'
import { postRequest } from '../_shared/test-utils.ts'
import { handler, type Deps } from './index.ts'

const E1 = '11111111-1111-4111-8111-111111111111'
const E2 = '22222222-2222-4222-8222-222222222222'
const USER = { id: 'user-1' }
const AT = '2026-01-01T00:00:00Z'

type Reply = { data: unknown; error: unknown }

type Fake = {
  loaded: Reply
  commit: Reply
  flag: Reply
  rpcCalls: Record<string, any[]>
}

const PAYOUT = {
  event_id: E1,
  rule_key: 'study.card_passed',
  occasion: 'session:s1:card:c1',
  amount: 200
}

const RATED = {
  id: E1,
  type: 'card.rated',
  occurred_at: AT,
  payload: { card_id: 'c1', session_id: 's1', rating: 3, difficulty: 5 }
}

const BOGUS = { id: E2, type: 'bogus', occurred_at: AT, payload: {} }

const EMPTY_COMMIT = { events: {}, balance: 0, remainder: 0 }

function recorded(payouts: unknown[], remainder = 0) {
  return {
    data: { events: { [E1]: { outcome: 'recorded', payouts } }, balance: 0, remainder },
    error: null
  }
}

function duplicate(payouts: unknown[], remainder = 0) {
  return {
    data: { events: { [E1]: { outcome: 'duplicate', payouts } }, balance: 0, remainder },
    error: null
  }
}

const recordedPaid = recorded([PAYOUT], 200)
const duplicatePaid = duplicate([PAYOUT], 200)
const recordedNothing = recorded([])

function makeFake(overrides: Partial<Fake> = {}, user: { id: string } | null = USER) {
  const fake: Fake = {
    loaded: { data: { events: [], payouts: [] }, error: null },
    commit: { data: EMPTY_COMMIT, error: null },
    flag: { data: true, error: null },
    rpcCalls: { get_reward_buckets: [], capability_is_live_for: [], commit_reward_events: [] },
    ...overrides
  }

  const replies: Record<string, Reply> = {
    get_reward_buckets: fake.loaded,
    capability_is_live_for: fake.flag,
    commit_reward_events: fake.commit
  }

  const admin = {
    rpc: (fn: string, args: any) => {
      fake.rpcCalls[fn].push(args)
      return Promise.resolve(replies[fn])
    }
  } as unknown as SupabaseClient

  const deps: Deps = { admin, getUser: () => Promise.resolve(user) }

  return { fake, deps }
}

function rpcTotal(fake: Fake): number {
  return Object.values(fake.rpcCalls).flat().length
}

Deno.test('returns 401 when the token resolves to no user', async () => {
  const { deps, fake } = makeFake({}, null)
  const req = postRequest({ events: [] })

  const res = await handler(req, deps)

  assertEquals(res.status, 401)
  const total = rpcTotal(fake)

  assertEquals(total, 0)
  await res.body?.cancel()
})

Deno.test('returns 400 for a body that is not JSON', async () => {
  const { deps, fake } = makeFake()
  const req = postRequest('{nope')

  const res = await handler(req, deps)

  assertEquals(res.status, 400)
  const total = rpcTotal(fake)

  assertEquals(total, 0)
  await res.body?.cancel()
})

Deno.test('returns 400 for a literal null body', async () => {
  const { deps, fake } = makeFake()
  const req = postRequest('null')

  const res = await handler(req, deps)

  assertEquals(res.status, 400)
  const total = rpcTotal(fake)

  assertEquals(total, 0)
  await res.body?.cancel()
})

Deno.test('returns 400 for a malformed envelope without touching the database', async () => {
  const { deps, fake } = makeFake()
  const req = postRequest({ events: [{ id: 'nope' }] })

  const res = await handler(req, deps)

  assertEquals(res.status, 400)
  const total = rpcTotal(fake)

  assertEquals(total, 0)
  await res.body?.cancel()
})

Deno.test('skips an unknown event type instead of returning 400', async () => {
  const { deps, fake } = makeFake()
  const req = postRequest({ events: [BOGUS] })

  const res = await handler(req, deps)
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body.events, { [E2]: { outcome: 'skipped', payouts: [] } })
  assertEquals(fake.rpcCalls.get_reward_buckets.length, 0)
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_events, [])
})

Deno.test('skips loading buckets and commits an empty batch when no event maps to a bucket', async () => {
  const { deps, fake } = makeFake()
  const req = postRequest({ events: [] })

  const res = await handler(req, deps)
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body, { state: { balance: 0, remainder: 0 }, events: {} })
  assertEquals(fake.rpcCalls.get_reward_buckets.length, 0)
  assertEquals(fake.rpcCalls.commit_reward_events, [
    { p_member: USER.id, p_events: [], p_buckets_by_event: {}, p_payouts: [] }
  ])
})

Deno.test('returns 403 when the commit raises RW001 for an inactive member', async () => {
  const { deps, fake } = makeFake({
    commit: { data: null, error: { code: 'RW001', message: 'No active member user-1' } }
  })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)
  const text = await res.text()

  assertEquals(res.status, 403)
  assertEquals(text, 'Forbidden')
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_member, USER.id)
})

Deno.test('returns 500 for the retired P0002 code', async () => {
  const { deps } = makeFake({ commit: { data: null, error: { code: 'P0002' } } })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)

  assertEquals(res.status, 500)
  await res.body?.cancel()
})

Deno.test('returns 500 when the commit fails for another reason', async () => {
  const { deps } = makeFake({ commit: { data: null, error: { code: 'XX000' } } })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)

  assertEquals(res.status, 500)
  await res.body?.cancel()
})

Deno.test('returns 500 without committing when loading the buckets fails', async () => {
  const { deps, fake } = makeFake({ loaded: { data: null, error: { message: 'boom' } } })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)

  assertEquals(res.status, 500)
  assertEquals(fake.rpcCalls.commit_reward_events.length, 0)
  await res.body?.cancel()
})

Deno.test('loads the batch buckets for the member and commits events, bucket map, and payouts', async () => {
  const { deps, fake } = makeFake({ commit: recordedPaid })
  const req = postRequest({ events: [RATED, BOGUS] })

  const res = await handler(req, deps)
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body, {
    state: { balance: 0, remainder: 200 },
    events: {
      [E1]: { outcome: 'recorded', payouts: [PAYOUT] },
      [E2]: { outcome: 'skipped', payouts: [] }
    }
  })
  assertEquals(fake.rpcCalls.get_reward_buckets, [{ p_member: USER.id, p_buckets: ['session:s1'] }])
  assertEquals(fake.rpcCalls.commit_reward_events, [
    {
      p_member: USER.id,
      p_events: [RATED],
      p_buckets_by_event: { [E1]: ['session:s1'] },
      p_payouts: [PAYOUT]
    }
  ])
})

Deno.test('sends an event already stored to the commit without a bucket entry or payout', async () => {
  const { deps, fake } = makeFake({
    loaded: { data: { events: [RATED], payouts: [PAYOUT] }, error: null },
    commit: duplicatePaid
  })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body.events[E1], { outcome: 'duplicate', payouts: [PAYOUT] })
  assertEquals(fake.rpcCalls.commit_reward_events, [
    { p_member: USER.id, p_events: [RATED], p_buckets_by_event: {}, p_payouts: [] }
  ])
})

Deno.test('reports a race duplicate with the payouts the commit returns', async () => {
  const { deps, fake } = makeFake({ commit: duplicatePaid })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body.events, { [E1]: { outcome: 'duplicate', payouts: [PAYOUT] } })
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_buckets_by_event, { [E1]: ['session:s1'] })
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_payouts, [PAYOUT])
})

Deno.test('passes an id repeated in the batch to the commit twice with a single bucket entry', async () => {
  const { deps, fake } = makeFake({ commit: recordedPaid })
  const req = postRequest({ events: [RATED, RATED] })

  const res = await handler(req, deps)

  assertEquals(res.status, 200)
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_events, [RATED, RATED])
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_buckets_by_event, { [E1]: ['session:s1'] })
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_payouts, [PAYOUT])
  await res.body?.cancel()
})

Deno.test('ignores stored rows that no longer parse', async () => {
  const stale = { ...RATED, id: E2, payload: { card_id: 'c2', session_id: 's1', rating: 3 } }
  const junkPayout = { ...PAYOUT, event_id: E2, amount: '200' }
  const { deps, fake } = makeFake({
    loaded: { data: { events: [stale], payouts: [junkPayout] }, error: null }
  })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)

  assertEquals(res.status, 200)
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_payouts, [PAYOUT])
  await res.body?.cancel()
})

Deno.test('still records the events but drops the study payouts while session rewards are off', async () => {
  const { deps, fake } = makeFake({ flag: { data: false, error: null }, commit: recordedNothing })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body, {
    state: { balance: 0, remainder: 0 },
    events: { [E1]: { outcome: 'recorded', payouts: [] } }
  })
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_events, [RATED])
  assertEquals(fake.rpcCalls.commit_reward_events[0].p_payouts, [])
})

Deno.test('returns 500 without committing when the flag lookup fails', async () => {
  const { deps, fake } = makeFake({ flag: { data: null, error: { message: 'boom' } } })
  const req = postRequest({ events: [RATED] })

  const res = await handler(req, deps)

  assertEquals(res.status, 500)
  assertEquals(fake.rpcCalls.commit_reward_events.length, 0)
  await res.body?.cancel()
})
