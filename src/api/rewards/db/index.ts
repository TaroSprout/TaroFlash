import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import {
  parseBucket,
  parseConfirmResponse,
  type BucketRows,
  type ConfirmResponse,
  type RewardEvent,
  type RewardKey,
  type RewardState
} from '@shared/rewards'

export type SessionEarnings = {
  base: number
  bonus: number
  balance: number
}

/** The base and difficulty-bonus paperclips the session paid, each already the whole floored paperclips (never a fraction), plus the member's resulting whole-clip balance. Reads the member's own rows only. */
export async function fetchSessionEarnings(session_id: string): Promise<SessionEarnings> {
  const { data, error } = await supabase
    .rpc('get_session_earnings', { p_session_id: session_id })
    .single()

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }

  return data as SessionEarnings
}

function throwRead({ message }: { message: string }): never {
  logger.error(message)
  throw new Error(message)
}

export async function fetchRewardState(): Promise<RewardState> {
  const { data, error } = await supabase.rpc('get_reward_state').single()

  if (error) throwRead(error)

  return data as RewardState
}

export async function fetchRewardBucket(bucket: RewardKey): Promise<BucketRows> {
  const { data, error } = await supabase.rpc('get_reward_bucket', { p_bucket: bucket })

  if (error) throwRead(error)

  const rows = parseBucket(data)

  if (!rows) throwRead({ message: `get_reward_bucket returned a malformed bucket: ${bucket}` })

  return rows
}

export async function confirmRewardEvents(events: RewardEvent[]): Promise<ConfirmResponse> {
  const body = { events }
  const { data, error } = await supabase.functions.invoke('confirm-reward-events', { body })

  if (error) {
    logger.error(`confirm-reward-events failed: ${error.message}`)
    throw error
  }

  const sent_ids = events.map(({ id }) => id)
  const response = parseConfirmResponse(data, sent_ids)

  if (!response) {
    logger.error('confirm-reward-events returned a malformed response')
    throw new Error('malformed_response')
  }

  return response
}
