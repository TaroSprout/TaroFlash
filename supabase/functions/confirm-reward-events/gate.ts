import type { SupabaseClient } from '@supabase/supabase-js'
import { STUDY_RULE_KEYS, type Payout } from '@shared/rewards'

const STUDY_RULES: ReadonlySet<string> = new Set(STUDY_RULE_KEYS)

async function studyRewardsLive(admin: SupabaseClient, memberId: string): Promise<boolean> {
  const { data, error } = await admin.rpc('capability_is_live_for', {
    p_key: 'session_rewards',
    p_member: memberId
  })

  if (error) throw error

  return data === true
}

export async function gateStudyPayouts(
  admin: SupabaseClient,
  memberId: string,
  newPayouts: Payout[]
): Promise<Payout[]> {
  if (await studyRewardsLive(admin, memberId)) return newPayouts

  return newPayouts.filter(({ rule_key }) => !STUDY_RULES.has(rule_key))
}
