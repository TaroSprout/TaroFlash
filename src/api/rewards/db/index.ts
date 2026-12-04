import { callRpc } from '@/api/rpc'
import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import type { RewardKey } from '@shared/rewards'

export type PaperclipAward = {
  key: RewardKey
  occasion: string
  amount: number
}

function fail(message: string): never {
  logger.error(message)
  throw new Error(message)
}

export function parseBalance(data: unknown, source: string): number {
  if (typeof data === 'number' && Number.isInteger(data)) return data

  fail(`${source} returned a malformed balance`)
}

export async function fetchPaperclipBalance(): Promise<number> {
  const { data, error } = await supabase.rpc('get_paperclip_balance')

  if (error) fail(error.message)

  return parseBalance(data, 'get_paperclip_balance')
}

export function awardPaperclips(awards: PaperclipAward[]): Promise<number> {
  return callRpc('award_paperclips', { p_awards: awards }, parseBalance)
}
