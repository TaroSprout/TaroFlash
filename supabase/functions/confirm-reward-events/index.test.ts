import { assertEquals } from '@std/assert'
import type { SupabaseClient } from '@supabase/supabase-js'
import { postRequest } from '../_shared/test-utils.ts'
import { handler, type Deps } from './index.ts'

const E1 = '11111111-1111-4111-8111-111111111111'
const E2 = '22222222-2222-4222-8222-222222222222'
const USER = { id: 'user-1' }
const AT = '2026-01-01T00:00:00Z'

type Fake = {
  stored: { data: unknown; error: unknown }
  commit: { data: unknown; error: unknown }
  flag: { data: unknown; error: unknown }
  rpcCalls: { fn: string; args: any }[]
  pages: { data: unknown; error: unknown }[]
  ranges: number[]
}

function makeFake(overrides: Partial<Fake> = {}, user: { id: string } | null = USER) {
  const fake: Fake = {
    stored: { data: [], error: null },
    commit: {
      data: { recorded: [], paid: [], balance: 0, remainder: 0 },
      error: null
    },
    flag: { data: true, error: null },
    rpcCalls: [],
    pages: [],
    ranges: [],
    ...overrides
  }

  const stored: any = {
    eq: () => stored,
    overlaps: () => stored,
    order: () => stored,
    range: (from: number) => {
      fake.ranges.push(from)
      return stored
    },
    returns: () => Promise.resolve(fake.pages[fake.ranges.length - 1] ?? fake.stored)
  }

  const admin = {
    from: () => ({ select: () => stored }),
    rpc: (fn: string, args: any) => {
      fake.rpcCalls.push({ fn, args })
      return Promise.resolve(fn === 'capability_is_live_for' ? fake.flag : fake.commit)
    }
  } as unknown as SupabaseClient

  const deps: Deps = { admin, getUser: () => Promise.resolve(user) }

  return { fake, deps }
}

function commitCalls(fake: Fake) {
  return fake.rpcCalls.filter(({ fn }) => fn === 'commit_reward_events')
}

function rated(id: string, card: string) {
  return {
    id,
    type: 'card.rated',
    occurred_at: AT,
    payload: { card_id: card, session_id: 's1', rating: 3, difficulty: 5 }
  }
}

Deno.test('answers an OPTIONS preflight with 204', async () => {
  const { deps } = makeFake()

  const res = await handler(new Request('http://localhost', { method: 'OPTIONS' }), deps)

  assertEquals(res.status, 204)
})

Deno.test('rejects a non-POST method with 405', async () => {
  const { deps } = makeFake()

  const res = await handler(new Request('http://localhost', { method: 'GET' }), deps)

  assertEquals(res.status, 405)
  await res.body?.cancel()
})

Deno.test('returns 401 without an Authorization header', async () => {
  const { deps } = makeFake()

  const res = await handler(postRequest({ events: [] }, {}), deps)

  assertEquals(res.status, 401)
  await res.body?.cancel()
})

Deno.test('returns 401 when the token resolves to no user', async () => {
  const { deps } = makeFake({}, null)

  const res = await handler(postRequest({ events: [] }), deps)

  assertEquals(res.status, 401)
  await res.body?.cancel()
})

Deno.test('returns 400 for a body that is not JSON', async () => {
  const { deps, fake } = makeFake()

  const res = await handler(postRequest('{nope'), deps)

  assertEquals(res.status, 400)
  assertEquals(fake.rpcCalls.length, 0)
  await res.body?.cancel()
})

Deno.test('returns 400 for a bad envelope without committing', async () => {
  const { deps, fake } = makeFake()

  const res = await handler(postRequest({ events: [{ id: 'nope' }] }), deps)

  assertEquals(res.status, 400)
  assertEquals(fake.rpcCalls.length, 0)
  await res.body?.cancel()
})

Deno.test('returns 403 when the commit refuses a member pending deletion', async () => {
  const { deps, fake } = makeFake({
    commit: { data: null, error: { code: 'P0002', message: 'No active member user-1' } }
  })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)

  assertEquals(res.status, 403)
  assertEquals(await res.text(), 'Forbidden')
  assertEquals(commitCalls(fake).length, 1)
  assertEquals(commitCalls(fake)[0].args.p_member, USER.id)
})

Deno.test('returns 500 when the commit fails for another reason', async () => {
  const { deps } = makeFake({ commit: { data: null, error: { code: 'XX000' } } })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)

  assertEquals(res.status, 500)
  await res.body?.cancel()
})

Deno.test('returns 500 when loading the stored buckets fails', async () => {
  const { deps } = makeFake({ stored: { data: null, error: { message: 'boom' } } })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)

  assertEquals(res.status, 500)
  await res.body?.cancel()
})

Deno.test('commits the planned events and grants and reports the outcome per event', async () => {
  const grant = {
    event_id: E1,
    rule_key: 'study.card_passed',
    occasion: 'session:s1:card:c1',
    amount: 200
  }
  const { deps, fake } = makeFake({
    commit: { data: { recorded: [E1], paid: [grant], balance: 3, remainder: 200 }, error: null }
  })
  const bogus = { id: E2, type: 'bogus', occurred_at: AT, payload: {} }

  const res = await handler(postRequest({ events: [rated(E1, 'c1'), bogus] }), deps)

  assertEquals(res.status, 200)
  assertEquals(await res.json(), {
    state: { balance: 3, remainder: 200 },
    events: {
      [E1]: {
        outcome: 'recorded',
        grants: [{ rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }]
      },
      [E2]: { outcome: 'skipped', grants: [] }
    }
  })
  assertEquals(commitCalls(fake)[0].args.p_member, USER.id)
  assertEquals(commitCalls(fake)[0].args.p_grants, [grant])
})

Deno.test('reports an event the database already held as a duplicate with its original grants', async () => {
  const ledger = {
    event_id: E1,
    rule_key: 'study.card_passed',
    occasion: 'session:s1:card:c1',
    amount: 200
  }
  const stored = {
    id: E1,
    type: 'card.rated',
    occurred_at: AT,
    payload: rated(E1, 'c1').payload,
    buckets: ['session:s1'],
    paperclip_ledger: [ledger]
  }
  const { deps, fake } = makeFake({
    stored: { data: [stored], error: null },
    commit: {
      data: { recorded: [], paid: [ledger], balance: 0, remainder: 200 },
      error: null
    }
  })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body.events[E1], {
    outcome: 'duplicate',
    grants: [{ rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }]
  })
  assertEquals(commitCalls(fake)[0].args.p_grants, [])
})

Deno.test('ignores a stored row whose payload no longer parses', async () => {
  const stale = {
    id: E2,
    type: 'card.rated',
    occurred_at: AT,
    payload: { card_id: 'c2', session_id: 's1', rating: 3 },
    buckets: ['session:s1'],
    paperclip_ledger: []
  }
  const { deps, fake } = makeFake({ stored: { data: [stale], error: null } })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)

  assertEquals(res.status, 200)
  assertEquals(commitCalls(fake)[0].args.p_grants, [
    { rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200, event_id: E1 }
  ])
  await res.body?.cancel()
})

Deno.test('still records the events but drops the study grants while session rewards are off', async () => {
  const { deps, fake } = makeFake({
    flag: { data: false, error: null },
    commit: { data: { recorded: [E1], paid: [], balance: 0, remainder: 0 }, error: null }
  })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)

  assertEquals(res.status, 200)
  assertEquals(await res.json(), {
    state: { balance: 0, remainder: 0 },
    events: { [E1]: { outcome: 'recorded', grants: [] } }
  })
  assertEquals(commitCalls(fake).length, 1)
  assertEquals(commitCalls(fake)[0].args.p_events.length, 1)
  assertEquals(commitCalls(fake)[0].args.p_grants, [])
})

Deno.test('returns 500 without committing when the flag lookup fails', async () => {
  const { deps, fake } = makeFake({ flag: { data: null, error: { message: 'boom' } } })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)

  assertEquals(res.status, 500)
  assertEquals(commitCalls(fake).length, 0)
  await res.body?.cancel()
})

Deno.test('reads every bucket page and plans over the events and paid rows of all of them', async () => {
  const ledger = {
    event_id: E1,
    rule_key: 'study.card_passed',
    occasion: 'session:s1:card:c1',
    amount: 200
  }
  const filler = Array.from({ length: 1000 }, (_, i) => ({
    ...rated(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, `f${i}`),
    buckets: ['session:s1'],
    paperclip_ledger: []
  }))
  const held = {
    ...rated(E1, 'c1'),
    buckets: ['session:s1'],
    paperclip_ledger: [ledger]
  }
  const { deps, fake } = makeFake({
    pages: [
      { data: filler, error: null },
      { data: [held], error: null }
    ],
    commit: { data: { recorded: [], paid: [ledger], balance: 0, remainder: 200 }, error: null }
  })

  const res = await handler(postRequest({ events: [rated(E1, 'c1')] }), deps)
  const body = await res.json()

  assertEquals(fake.ranges, [0, 1000])
  assertEquals(body.events[E1], {
    outcome: 'duplicate',
    grants: [{ rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }]
  })
  assertEquals(commitCalls(fake)[0].args.p_grants, [])
})
