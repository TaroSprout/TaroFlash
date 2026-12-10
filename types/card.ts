import { type CardInput as FSRSCard } from 'ts-fsrs'

export type Review = FSRSCard

export type CardModKey = 'foil'

export type CardMod = { key: CardModKey; temporary: boolean }

export type CardBase = {
  // Persisted columns on the `cards` table.
  id: number
  deck_id?: number
  front_text?: string
  back_text?: string
  note?: string
  created_at?: string
  updated_at?: string
  // Base62 fractional-indexing key. Ordering is plain lexicographic byte
  // comparison — see `src/utils/card/rank.ts`.
  rank?: string
  member_id?: string

  // View-derived fields (cards_with_images). Optional because they don't
  // appear on direct upserts; they're only present on reads through the view.
  // The runtime allow-list in `src/utils/card/payload.ts` keeps these from
  // leaking into upsert payloads.
  front_image_path?: string
  back_image_path?: string
  is_duplicate?: boolean
  last_rating?: number | null

  // Joined relation from `reviews` (per-card review state). Optional for the
  // same reason as the view-derived fields above.
  review?: Review
  mods?: CardMod[]
}

declare global {
  type Review = FSRSCard
  type Card = Prettify<CardBase>
  type CardSide = 'front' | 'back' | 'cover'
}
