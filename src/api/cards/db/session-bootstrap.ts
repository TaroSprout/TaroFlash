import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import { withTextCardIds } from '@/utils/card/text-ids'
import { withTextId } from '@/utils/deck/text-ids'

const EMPTY_BOOTSTRAP: SessionBootstrap = { decks: [], cards: [], top_up: [] }

export async function fetchSessionBootstrap(deck_ids: string[]): Promise<SessionBootstrap> {
  const { data, error } = await supabase.rpc('get_session_decks_and_cards', {
    p_deck_ids: deck_ids
  })

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }

  const { decks, cards, top_up } = (data as SessionBootstrap | null) ?? EMPTY_BOOTSTRAP

  return {
    decks: decks.map(withTextId),
    cards: cards.map(withTextCardIds),
    top_up: top_up.map(withTextCardIds)
  }
}
