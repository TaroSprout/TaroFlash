import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'

export async function fetchSessionBootstrap(deck_ids: number[]): Promise<SessionBootstrap> {
  const { data, error } = await supabase.rpc('get_session_decks_and_cards', {
    p_deck_ids: deck_ids
  })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }

  return (data as SessionBootstrap | null) ?? { decks: [], cards: [], top_up: [] }
}
