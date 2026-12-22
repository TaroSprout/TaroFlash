declare type Media = {
  id?: string
  created_at?: string
  deleted_at?: string
  card_id?: string
  deck_id?: string
  slot: MediaSlot
  bucket: string
  path: string
}

declare type MediaSlot = 'card_front' | 'card_back' | 'deck_cover'
