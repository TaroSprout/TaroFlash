import type { SupabaseClient } from '@supabase/supabase-js'
import { STUDY_RULE_KEYS, type Paid } from '@shared/rewards'

const STUDY_RULES: ReadonlySet<string> = new Set(STUDY_RULE_KEYS)

async function studyRewardsLive(admin: SupabaseClient, memberId: string): Promise<boolean> {
  const { data, error } = await admin.rpc('capability_is_live_for', {
    p_key: 'session_rewards',
    p_member: memberId
  })

  if (error) throw error

  return data === true
}

export async function gateStudyGrants(
  admin: SupabaseClient,
  memberId: string,
  grants: Paid[]
): Promise<Paid[]> {
  if (await studyRewardsLive(admin, memberId)) return grants

  return grants.filter(({ rule_key }) => !STUDY_RULES.has(rule_key))
}
