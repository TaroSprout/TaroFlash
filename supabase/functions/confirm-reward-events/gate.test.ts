import { assertEquals, assertRejects } from '@std/assert'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Paid } from '@shared/rewards'
import { gateStudyGrants } from './gate.ts'

const MEMBER = 'member-1'
const E1 = '11111111-1111-4111-8111-111111111111'

const study = {
  event_id: E1,
  rule_key: 'study.card_passed',
  occasion: 'session:s1:card:c1',
  amount: 200
} as unknown as Paid
const bonus = {
  event_id: E1,
  rule_key: 'study.session_completion_bonus',
  occasion: 'session:s1',
  amount: 100
} as unknown as Paid
const other = { ...study, rule_key: 'milestone.first_deck' } as unknown as Paid

function makeAdmin(result: { data: unknown; error: unknown }) {
  const calls: { fn: string; args: unknown }[] = []
  const admin = {
    rpc: (fn: string, args: unknown) => {
      calls.push({ fn, args })
      return Promise.resolve(result)
    }
  } as unknown as SupabaseClient

  return { admin, calls }
}

Deno.test('passes every grant through when session rewards are live', async () => {
  const { admin, calls } = makeAdmin({ data: true, error: null })

  const kept = await gateStudyGrants(admin, MEMBER, [study, bonus, other])

  assertEquals(kept, [study, bonus, other])
  assertEquals(calls, [
    { fn: 'capability_is_live_for', args: { p_key: 'session_rewards', p_member: MEMBER } }
  ])
})

Deno.test('drops only the study rules when session rewards are off', async () => {
  const { admin } = makeAdmin({ data: false, error: null })

  const kept = await gateStudyGrants(admin, MEMBER, [study, bonus, other])

  assertEquals(kept, [other])
})

Deno.test('treats a missing flag answer as off', async () => {
  const { admin } = makeAdmin({ data: null, error: null })

  const kept = await gateStudyGrants(admin, MEMBER, [study])

  assertEquals(kept, [])
})

Deno.test('throws when the flag lookup errors', async () => {
  const { admin } = makeAdmin({ data: null, error: new Error('boom') })

  await assertRejects(() => gateStudyGrants(admin, MEMBER, [study]), Error, 'boom')
})
