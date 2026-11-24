import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  isRewardKey,
  type Grant,
  type Paid,
  type RewardKey,
  type RewardState
} from '@shared/rewards'
import { planBatch, sentBuckets, type HeldEvent, type Loaded, type Plan } from './batch.ts'
import { gateStudyGrants } from './gate.ts'
import { toPaid, type LedgerRow } from './keys.ts'
import { toRewardEvent } from './payload.ts'
import { parseBatch, type IncomingEvent } from './request.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
}

export type AuthedUser = { id: string }

export type Deps = {
  getUser: (authHeader: string) => Promise<AuthedUser | null>
  admin: SupabaseClient
}

export type Outcome = 'recorded' | 'duplicate' | 'skipped'

export type EventOutcome = { outcome: Outcome; grants: Grant[] }

export type ConfirmResponse = {
  state: RewardState
  events: Record<string, EventOutcome>
}

type StoredRow = {
  id: string
  type: string
  occurred_at: string
  payload: Record<string, unknown>
  buckets: string[]
  paperclip_ledger: LedgerRow[]
}

type Committed = RewardState & {
  recorded: string[]
  paid: LedgerRow[]
}

const PENDING_DELETION = 'P0002'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' }
  })
}

function err(message: string, status: number) {
  return new Response(message, { status, headers: cors })
}

async function readBody(req: Request): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    return null
  }
}

function toHeldEvent(row: StoredRow): HeldEvent | null {
  const event = toRewardEvent(row)

  if (!event) return null

  const buckets = row.buckets.filter(isRewardKey)

  return { ...event, buckets }
}

const BUCKET_PAGE_SIZE = 1000

async function fetchBucketPage(
  admin: SupabaseClient,
  memberId: string,
  buckets: readonly RewardKey[],
  from: number
): Promise<StoredRow[]> {
  const { data, error } = await admin
    .from('reward_events')
    .select(
      'id, type, occurred_at, payload, buckets, paperclip_ledger!paperclip_ledger_member_id_event_id_fkey(event_id, rule_key:source, occasion, amount)'
    )
    .eq('member_id', memberId)
    .overlaps('buckets', buckets)
    .order('recorded_at')
    .order('id')
    .range(from, from + BUCKET_PAGE_SIZE - 1)
    .returns<StoredRow[]>()

  if (error) throw error

  return data
}

async function fetchBucketRows(
  admin: SupabaseClient,
  memberId: string,
  buckets: readonly RewardKey[]
): Promise<StoredRow[]> {
  const rows: StoredRow[] = []

  for (let from = 0; ; from += BUCKET_PAGE_SIZE) {
    const page = await fetchBucketPage(admin, memberId, buckets, from)
    rows.push(...page)

    if (page.length < BUCKET_PAGE_SIZE) return rows
  }
}

async function loadBuckets(
  admin: SupabaseClient,
  memberId: string,
  buckets: readonly RewardKey[]
): Promise<Loaded> {
  if (buckets.length === 0) return { events: [], paid: [] }

  const data = await fetchBucketRows(admin, memberId, buckets)
  const events = data.flatMap((row) => toHeldEvent(row) ?? [])
  const paid = toPaid(data.flatMap(({ paperclip_ledger }) => paperclip_ledger))

  return { events, paid }
}

function grantsOf(paid: readonly Paid[], eventId: string): Grant[] {
  return paid
    .filter(({ event_id }) => event_id === eventId)
    .map(({ rule_key, occasion, amount }) => ({ rule_key, occasion, amount }))
}

function outcomes(
  incoming: readonly IncomingEvent[],
  plan: Plan,
  committed: Committed
): Record<string, EventOutcome> {
  const skipped = new Set(plan.skipped)
  const recorded = new Set(committed.recorded)
  const paid = toPaid(committed.paid)
  const entries = incoming.map(({ id }): [string, EventOutcome] => {
    if (skipped.has(id)) return [id, { outcome: 'skipped', grants: [] }]

    const outcome = recorded.has(id) ? 'recorded' : 'duplicate'

    return [id, { outcome, grants: grantsOf(paid, id) }]
  })

  return Object.fromEntries(entries)
}

export async function handler(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return err('Method Not Allowed', 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return err('Unauthorized', 401)

  const user = await deps.getUser(authHeader)
  if (!user) return err('Unauthorized', 401)

  const incoming = parseBatch(await readBody(req))
  if (!incoming) return err('Bad Request', 400)

  const { admin } = deps

  try {
    const loaded = await loadBuckets(admin, user.id, sentBuckets(incoming))
    const plan = planBatch(incoming, loaded)
    const grants = await gateStudyGrants(admin, user.id, plan.grants)

    const { data, error } = await admin.rpc('commit_reward_events', {
      p_member: user.id,
      p_events: plan.events,
      p_grants: grants
    })

    if (error?.code === PENDING_DELETION) return err('Forbidden', 403)
    if (error) throw error

    const committed: Committed = data
    const { balance, remainder } = committed
    const body: ConfirmResponse = {
      state: { balance, remainder },
      events: outcomes(incoming, plan, committed)
    }

    return json(body)
  } catch (e) {
    console.error('confirm-reward-events failed', e)
    return err('Could not confirm reward events', 500)
  }
}

if (import.meta.main) {
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  Deno.serve((req) =>
    handler(req, {
      admin,
      getUser: async (authHeader) => {
        const userClient = createClient(
          Deno.env.get('SUPABASE_URL')!,
          Deno.env.get('SUPABASE_ANON_KEY')!,
          { global: { headers: { Authorization: authHeader } } }
        )
        const {
          data: { user },
          error: authError
        } = await userClient.auth.getUser()
        return authError || !user ? null : user
      }
    })
  )
}
