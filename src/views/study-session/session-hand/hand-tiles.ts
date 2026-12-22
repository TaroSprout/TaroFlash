import type { CardTrait } from '@shared/card-traits'
import type { CardTraits } from '@/composables/study-session'

export type HandTile = {
  card_id: string
  cover?: DeckCover
}

export type HandTileView = HandTile & {
  tilt: number
  order: number
  traits: readonly CardTrait[]
}

export type TileJitter = { x: number; y: number }

type TileCard = Pick<Card, 'id' | 'deck_id'>

type TileDeck = Pick<SessionDeck, 'id' | 'cover_config'>

const HAND_ROWS = 3
const MIN_TILT_DEG = 0.3
const TILT_SPAN_DEG = 0.7
export const MAX_TILT_DEG = MIN_TILT_DEG + TILT_SPAN_DEG
const UNIT_SCALE = 0x80000000
const MIX_SHIFT_WIDE = 16
const MIX_SHIFT_NARROW = 13
const JITTER_X_PX = 4
export const JITTER_Y_PX = 36
const JITTER_X_SALT = 0x9e3779b9
const JITTER_Y_SALT = 0x7f4a7c15
const HASH_MAX = 0xffffffff
const MIX_FIRST = 0x85ebca6b
const MIX_SECOND = 0xc2b2ae35
const TEXT_HASH_START = 0x811c9dc5
const TEXT_HASH_PRIME = 0x01000193
const NO_TRAITS: readonly CardTrait[] = []

export function handTilesOf(cards: readonly TileCard[], decks: readonly TileDeck[]): HandTile[] {
  const entries = decks.map((deck) => [deck.id, deck.cover_config] as const)
  const covers = new Map(entries)

  return cards.map((card) => ({
    card_id: card.id,
    cover: card.deck_id === undefined ? undefined : covers.get(card.deck_id)
  }))
}

export function handTileViewsOf(
  cards: readonly TileCard[],
  decks: readonly TileDeck[],
  card_traits: CardTraits
): HandTileView[] {
  const tiles = handTilesOf(cards, decks)

  return tiles.map((tile, index) => ({
    ...tile,
    tilt: tileTiltOf(tile.card_id),
    order: readingOrderOf(index, tiles.length),
    traits: card_traits[tile.card_id] ?? NO_TRAITS
  }))
}

export function offerCardsOf<C extends Card>(
  offer: readonly Pick<HandTile, 'card_id'>[],
  cards: readonly C[]
): C[] {
  const entries = cards.map((card) => [card.id, card] as const)
  const by_id = new Map(entries)

  return offer.flatMap(({ card_id }) => by_id.get(card_id) ?? [])
}

export function tileTiltOf(card_id: string): number {
  const seed = textHash(card_id)
  const hash = fmix32(seed)
  const unit = (hash >>> 1) / UNIT_SCALE
  const magnitude = MIN_TILT_DEG + TILT_SPAN_DEG * unit

  return hash & 1 ? -magnitude : magnitude
}

export function tileJitterOf(card_id: string): TileJitter {
  return {
    x: jitterOf(card_id, { salt: JITTER_X_SALT, reach: JITTER_X_PX }),
    y: jitterOf(card_id, { salt: JITTER_Y_SALT, reach: JITTER_Y_PX })
  }
}

export function readingOrderOf(index: number, count: number): number {
  const row = index % HAND_ROWS
  const col = Math.floor(index / HAND_ROWS)
  const cols = Math.ceil(count / HAND_ROWS)

  return row * cols + col
}

function jitterOf(card_id: string, { salt, reach }: { salt: number; reach: number }): number {
  const seed = textHash(card_id)
  const hash = fmix32(seed ^ salt)
  const unit = hash / HASH_MAX

  return Math.round((unit * 2 - 1) * reach)
}

function textHash(text: string): number {
  let hash = TEXT_HASH_START

  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)

    hash = Math.imul(hash ^ code, TEXT_HASH_PRIME)
  }

  return hash
}

function fmix32(seed: number): number {
  let hash = seed | 0

  hash ^= hash >>> MIX_SHIFT_WIDE
  hash = Math.imul(hash, MIX_FIRST)
  hash ^= hash >>> MIX_SHIFT_NARROW
  hash = Math.imul(hash, MIX_SECOND)
  hash ^= hash >>> MIX_SHIFT_WIDE

  return hash >>> 0
}
