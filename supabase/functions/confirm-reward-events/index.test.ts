import { assertEquals } from '@std/assert'
import type { SupabaseClient } from '@supabase/supabase-js'
import { handler, type Deps } from './index.ts'

const E1 = '11111111-1111-4111-8111-111111111111'
const E2 = '22222222-2222-4222-8222-222222222222'
const USER = { id: 'user-1' }
const AT = '2026-01-01T00:00:00Z'

type Fake = {
  member: { data: unknown; error: unknown }
  stored: { data: unknown; error: unknown }
  commit: { data: unknown; error: unknown }
  rpcCalls: { fn: string; args: any }[]
}

function makeFake(overrides: Partial<Fake> = {}) {
  const fake: Fake = {
    member: { data: { delete_at: null }, error: null },
    stored: { data: [], error: null },
    commit: {
      data: { recorded: [], paid: [], balance: 0, remainder: 0 },
      error: null
    },
    rpcCalls: [],
    ...overrides
  }

  const stored: any = {
    eq: () => stored,
    overlaps: () => stored,
    order: () => stored,
    returns: () => Promise.resolve(fake.stored)
  }

  const admin = {
    from: (table: string) => ({
      select: () =>
        table === 'members'
          ? { eq: () => ({ maybeSingle: () => Promise.resolve(fake.member) }) }
          : stored
    }),
    rpc: (fn: string, args: any) => {
      fake.rpcCalls.push({ fn, args })
      return Promise.resolve(fake.commit)
    }
  } as unknown as SupabaseClient

  return { fake, admin }
}

function deps(admin: SupabaseClient, user: { id: string } | null = USER): Deps {
  return { admin, getUser: () => Promise.resolve(user) }
}

function post(body: unknown, headers: Record<string, string> = { Authorization: 'Bearer t' }) {
  return new Request('http://localhost', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body)
  })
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
  const { admin } = makeFake()

  const res = await handler(new Request('http://localhost', { method: 'OPTIONS' }), deps(admin))

  assertEquals(res.status, 204)
})

Deno.test('rejects a non-POST method with 405', async () => {
  const { admin } = makeFake()

  const res = await handler(new Request('http://localhost', { method: 'GET' }), deps(admin))

  assertEquals(res.status, 405)
  await res.body?.cancel()
})

Deno.test('returns 401 without an Authorization header', async () => {
  const { admin } = makeFake()

  const res = await handler(post({ events: [] }, {}), deps(admin))

  assertEquals(res.status, 401)
  await res.body?.cancel()
})

Deno.test('returns 401 when the token resolves to no user', async () => {
  const { admin } = makeFake()

  const res = await handler(post({ events: [] }), deps(admin, null))

  assertEquals(res.status, 401)
  await res.body?.cancel()
})

Deno.test('returns 400 for a body that is not JSON', async () => {
  const { admin, fake } = makeFake()

  const res = await handler(post('{nope'), deps(admin))

  assertEquals(res.status, 400)
  assertEquals(fake.rpcCalls.length, 0)
  await res.body?.cancel()
})

Deno.test('returns 400 for a bad envelope without committing', async () => {
  const { admin, fake } = makeFake()

  const res = await handler(post({ events: [{ id: 'nope' }] }), deps(admin))

  assertEquals(res.status, 400)
  assertEquals(fake.rpcCalls.length, 0)
  await res.body?.cancel()
})

Deno.test('returns 403 when the member is pending deletion', async () => {
  const { admin, fake } = makeFake({
    member: { data: { delete_at: '2026-02-01T00:00:00Z' }, error: null }
  })

  const res = await handler(post({ events: [rated(E1, 'c1')] }), deps(admin))

  assertEquals(res.status, 403)
  assertEquals(fake.rpcCalls.length, 0)
  await res.body?.cancel()
})

Deno.test('returns 403 when the member row is missing', async () => {
  const { admin } = makeFake({ member: { data: null, error: null } })

  const res = await handler(post({ events: [rated(E1, 'c1')] }), deps(admin))

  assertEquals(res.status, 403)
  await res.body?.cancel()
})

Deno.test('returns 403 when the commit reports a pending-deletion member', async () => {
  const { admin } = makeFake({ commit: { data: null, error: { code: 'P0002' } } })

  const res = await handler(post({ events: [rated(E1, 'c1')] }), deps(admin))

  assertEquals(res.status, 403)
  await res.body?.cancel()
})

Deno.test('returns 500 when the commit fails for another reason', async () => {
  const { admin } = makeFake({ commit: { data: null, error: { code: 'XX000' } } })

  const res = await handler(post({ events: [rated(E1, 'c1')] }), deps(admin))

  assertEquals(res.status, 500)
  await res.body?.cancel()
})

Deno.test('returns 500 when loading the stored buckets fails', async () => {
  const { admin } = makeFake({ stored: { data: null, error: { message: 'boom' } } })

  const res = await handler(post({ events: [rated(E1, 'c1')] }), deps(admin))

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
  const { admin, fake } = makeFake({
    commit: { data: { recorded: [E1], paid: [grant], balance: 3, remainder: 200 }, error: null }
  })
  const bogus = { id: E2, type: 'bogus', occurred_at: AT, payload: {} }

  const res = await handler(post({ events: [rated(E1, 'c1'), bogus] }), deps(admin))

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
  assertEquals(fake.rpcCalls[0].fn, 'commit_reward_events')
  assertEquals(fake.rpcCalls[0].args.p_member, USER.id)
  assertEquals(fake.rpcCalls[0].args.p_grants, [grant])
})

Deno.test('reports an event the database already held as a duplicate with its original grants', async () => {
  const stored = {
    id: E1,
    type: 'card.rated',
    occurred_at: AT,
    payload: rated(E1, 'c1').payload,
    buckets: ['session:s1', 'not-a-key'],
    paperclip_ledger: [{ source: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }]
  }
  const { admin, fake } = makeFake({
    stored: { data: [stored], error: null },
    commit: {
      data: {
        recorded: [],
        paid: [
          {
            event_id: E1,
            rule_key: 'study.card_passed',
            occasion: 'session:s1:card:c1',
            amount: 200
          }
        ],
        balance: 0,
        remainder: 200
      },
      error: null
    }
  })

  const res = await handler(post({ events: [rated(E1, 'c1')] }), deps(admin))
  const body = await res.json()

  assertEquals(res.status, 200)
  assertEquals(body.events[E1], {
    outcome: 'duplicate',
    grants: [{ rule_key: 'study.card_passed', occasion: 'session:s1:card:c1', amount: 200 }]
  })
  assertEquals(fake.rpcCalls[0].args.p_grants, [])
})

Deno.test('ignores a stored row whose type is no longer recognised', async () => {
  const stale = {
    id: E2,
    type: 'retired.event',
    occurred_at: AT,
    payload: {},
    buckets: ['session:s1'],
    paperclip_ledger: []
  }
  const { admin, fake } = makeFake({ stored: { data: [stale], error: null } })

  const res = await handler(post({ events: [rated(E1, 'c1')] }), deps(admin))

  assertEquals(res.status, 200)
  assertEquals(fake.rpcCalls[0].args.p_grants.length, 1)
  await res.body?.cancel()
})
