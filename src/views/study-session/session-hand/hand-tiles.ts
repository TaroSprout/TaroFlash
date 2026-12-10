import { State, TypeConvert, type FSRS } from 'ts-fsrs'
import { clamp } from '@/utils/clamp'
import { difficultyOf, recallChanceOf } from '../session-grading'

export type HandTile = {
  card_id: number
  cover?: DeckCover
}

export type TileStats =
  | { kind: 'new' }
  | { kind: 'known'; recall: number | null; difficulty: number | null; overdue: boolean }

export type HandTileView = HandTile & {
  tilt: number
  order: number
  stats: TileStats
}

export type TileReading = {
  at: Date
  overdue_ids: readonly number[]
}

export type HandTileReading = TileReading & {
  schedulerFor: (deck_id?: number) => FSRS
}

export type TileJitter = { x: number; y: number }

type TileCard = Pick<Card, 'id' | 'deck_id'>

type TileDeck = Pick<SessionDeck, 'id' | 'cover_config'>

type Readout = { min: number; max: number; scale: number }

const HAND_ROWS = 3
const MIN_TILT_DEG = 0.3
const TILT_SPAN_DEG = 0.7
export const MAX_TILT_DEG = MIN_TILT_DEG + TILT_SPAN_DEG
const UNIT_SCALE = 0x80000000
const PERCENT = 100
const RECALL_READOUT = { min: 0, max: PERCENT, scale: PERCENT }
const DIFFICULTY_READOUT = { min: 1, max: 10, scale: 1 }
const MIX_SHIFT_WIDE = 16
const MIX_SHIFT_NARROW = 13
const JITTER_X_PX = 4
export const JITTER_Y_PX = 36
const JITTER_X_SALT = 0x9e3779b9
const JITTER_Y_SALT = 0x7f4a7c15
const HASH_MAX = 0xffffffff
const MIX_FIRST = 0x85ebca6b
const MIX_SECOND = 0xc2b2ae35

export function handTilesOf(cards: readonly TileCard[], decks: readonly TileDeck[]): HandTile[] {
  const entries = decks.map((deck) => [deck.id, deck.cover_config] as const)
  const covers = new Map(entries)

  return cards.map((card) => ({
    card_id: card.id,
    cover: card.deck_id === undefined ? undefined : covers.get(card.deck_id)
  }))
}

export function handTileViewsOf(
  cards: readonly Card[],
  decks: readonly TileDeck[],
  reading: HandTileReading
): HandTileView[] {
  const tiles = handTilesOf(cards, decks)

  return tiles.map((tile, index) => {
    const card = cards[index]
    const scheduler = reading.schedulerFor(card.deck_id)

    return {
      ...tile,
      tilt: tileTiltOf(tile.card_id),
      order: readingOrderOf(index, tiles.length),
      stats: tileStatsOf(card, scheduler, reading)
    }
  })
}

export function offerCardsOf<C extends Card>(
  offer: readonly Pick<HandTile, 'card_id'>[],
  cards: readonly C[]
): C[] {
  const entries = cards.map((card) => [card.id, card] as const)
  const by_id = new Map(entries)

  return offer.flatMap(({ card_id }) => by_id.get(card_id) ?? [])
}

export function tileStatsOf(card: Card, scheduler: FSRS, reading: TileReading): TileStats {
  const review = card.review

  if (!review || TypeConvert.state(review.state) === State.New) return { kind: 'new' }

  const recall = recallChanceOf(card, scheduler, reading.at)
  const difficulty = difficultyOf(card)

  return {
    kind: 'known',
    recall: readoutOf(recall, RECALL_READOUT),
    difficulty: readoutOf(difficulty, DIFFICULTY_READOUT),
    overdue: reading.overdue_ids.includes(card.id)
  }
}

export function tileTiltOf(card_id: number): number {
  const hash = fmix32(card_id)
  const unit = (hash >>> 1) / UNIT_SCALE
  const magnitude = MIN_TILT_DEG + TILT_SPAN_DEG * unit

  return hash & 1 ? -magnitude : magnitude
}

export function tileJitterOf(card_id: number): TileJitter {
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

export function handCoverImagesOf(tiles: readonly HandTile[]): string[] {
  const paths = tiles.map((tile) => tile.cover?.image_path).filter((path): path is string => !!path)

  return [...new Set(paths)]
}

function jitterOf(card_id: number, { salt, reach }: { salt: number; reach: number }): number {
  const hash = fmix32(card_id ^ salt)
  const unit = hash / HASH_MAX

  return Math.round((unit * 2 - 1) * reach)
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

function readoutOf(value: number | undefined, { min, max, scale }: Readout): number | null {
  if (value === undefined) return null

  const rounded = Math.round(value * scale)

  return clamp(rounded, min, max)
}
