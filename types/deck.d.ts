type CardImageLayout = 'above' | 'below' | 'behind'

type CardAttributes = {
  horizontal_alignment?: 'left' | 'center' | 'right'
  vertical_alignment?: 'top' | 'center' | 'bottom'
  text_size?: number
  image_layout?: CardImageLayout
}

type DeckCardAttributes = {
  front: CardAttributes
  back: CardAttributes
}

type Deck = {
  id: string
  created_at?: string
  updated_at?: string
  description?: string
  is_public?: boolean
  title?: string
  member_id?: number
  member_display_name?: string
  tags?: string[]
  study_config?: DeckConfig
  cover_config?: DeckCover
  card_attributes?: DeckCardAttributes
  has_image?: boolean
  card_count?: number
  rank?: number
  is_locked?: boolean
  // Scheduled deletion date for a locked deck; null outside grace.
  locked_delete_at?: string | null
  // Client-only: true while an optimistically-created deck's write is still
  // in flight. Never set by the server, never sent to it.
  pending?: boolean
  // Client-only: a stable key an optimistic create is rendered under, so the
  // grid doesn't re-key (and replay the pop-in) when the deck's `id` moves
  // from its temporary placeholder to the server's real one. Carried forward
  // across the refetch that follows, by `useMemberDecksQuery`.
  client_key?: string
}

type CardEditorMode = 'view' | 'edit' | 'import'

/**
 * Which face a card opens on. `random` is rolled per card at study time, not
 * stored — see the session engine's per-card memo.
 */
type CardStartingSide = 'front' | 'back' | 'random'

type DeckConfig = {
  shuffle?: boolean
  starting_side?: CardStartingSide
  is_spaced?: boolean
  auto_play?: boolean
}

type DeckCoverPattern =
  | 'diagonal-stripes'
  | 'saw'
  | 'wave'
  | 'bank-note'
  | 'aztec'
  | 'endless-clouds'
  | 'leaf'
  | 'squiggle'

type DeckCover = {
  palette?: PaletteName
  pattern?: DeckCoverPattern
  icon?: string
  // Public URL of a custom cover image. When set it fills the cover on its own
  // (palette/pattern/icon are kept but never shown). Lives in the `cover_config`
  // jsonb — while staged it holds a local objectURL; on save it becomes the
  // uploaded image's public URL.
  image_path?: string
}
