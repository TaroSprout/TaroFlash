import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  applyBatch,
  bucketsFor,
  buildConfirmResponse,
  MEMBER_INACTIVE,
  parseBatch,
  type BucketRows,
  type RewardEvent
} from '@shared/rewards'
import { gateStudyPayouts } from './gate.ts'
import { err, json, readBody } from '../_shared/http.ts'
import { authenticate, getUserFromHeader, type AuthDeps } from '../_shared/auth.ts'

export type Deps = AuthDeps & {
  admin: SupabaseClient
}

const NO_ROWS: BucketRows = { events: [], payouts: [] }

async function loadBuckets(
  admin: SupabaseClient,
  memberId: string,
  events: readonly RewardEvent[]
): Promise<BucketRows> {
  const buckets = bucketsFor(events)

  if (buckets.length === 0) return NO_ROWS

  const { data, error } = await admin.rpc('get_reward_buckets', {
    p_member: memberId,
    p_buckets: buckets
  })

  if (error) throw error

  return data
}

export async function handler(req: Request, deps: Deps): Promise<Response> {
  const auth = await authenticate(req, deps)

  if (auth instanceof Response) return auth

  const { user } = auth
  const batch = parseBatch(await readBody(req))

  if (!batch) return err('Bad Request', 400)

  const { admin } = deps

  try {
    const rows = await loadBuckets(admin, user.id, batch.events)
    const result = applyBatch(rows, batch)

    const { data, error } = await admin.rpc('commit_reward_events', {
      p_member: user.id,
      p_events: batch.events,
      p_buckets_by_event: result.bucketsByEvent,
      p_payouts: await gateStudyPayouts(admin, user.id, result.newPayouts)
    })

    if (error?.code === MEMBER_INACTIVE) return err('Forbidden', 403)
    if (error) throw error

    const response = buildConfirmResponse(data, result.skipped)

    return json(response)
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
      getUser: getUserFromHeader
    })
  )
}
