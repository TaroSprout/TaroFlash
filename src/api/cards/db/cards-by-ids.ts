import { supabase } from '@/supabase-client'
import logger from '@/utils/logger'
import { withTextCardIds } from '@/utils/card/text-ids'

/**
 * Named cards, whether or not they're due. A resumed session rebuilds the pile
 * it had, not the pile it would get today.
 */
export async function fetchCardsByIds(card_ids: string[]): Promise<Card[]> {
  if (!card_ids.length) return []

  const { data, error } = await supabase
    .from('cards')
    .select('*, review:reviews(*), mods:card_mods(key, temporary)')
    .in('id', card_ids)

  if (error) {
    logger.error(error.message)
    throw new Error(error.message)
  }

  const cards: Card[] = data ?? []

  return cards.map(withTextCardIds)
}
