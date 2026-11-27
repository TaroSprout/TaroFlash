import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import type { RewardKey } from '@shared/rewards'

export type SessionEarnings = {
  base: number
  bonus: number
}

export type PaperclipAward = {
  key: RewardKey
  occasion: string
  amount: number
}

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

function parseBalance(data: unknown, source: string): number {
  if (typeof data === 'number' && Number.isInteger(data)) return data

  fail(`${source} returned a malformed balance`)
}

export async function fetchSessionEarnings(session_id: string): Promise<SessionEarnings> {
  const { data, error } = await supabase
    .rpc('get_session_earnings', { p_session_id: session_id })
    .single()

  if (error) fail(error.message)

  return data as SessionEarnings
}

export async function fetchPaperclipBalance(): Promise<number> {
  const { data, error } = await supabase.rpc('get_paperclip_balance')

  if (error) fail(error.message)

  return parseBalance(data, 'get_paperclip_balance')
}

export async function awardPaperclips(awards: PaperclipAward[]): Promise<number> {
  const { data, error } = await supabase.rpc('award_paperclips', { p_awards: awards })

  if (error) fail(`award_paperclips failed: ${error.message}`)

  return parseBalance(data, 'award_paperclips')
}
