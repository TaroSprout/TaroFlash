import { State, TypeConvert, type FSRS } from 'ts-fsrs'
import { difficultyOf, recallChanceOf } from '../session-grading'

export type HandTile = {
  card_id: number
  cover?: DeckCover
}

export type TileStats =
  | { kind: 'new' }
  | { kind: 'known'; recall: number | null; difficulty: number | null }

export type HandTileView = HandTile & {
  tilt: number
  order: number
  stats: TileStats
}

export type HandTileReading = {
  schedulerFor: (deck_id?: number) => FSRS
  at: Date
}

type TileCard = Pick<Card, 'id' | 'deck_id'>

type TileDeck = Pick<SessionDeck, 'id' | 'cover_config'>

type Range = { min: number; max: number }

const HAND_ROWS = 3
const MIN_TILT_DEG = 0.3
const TILT_SPAN_DEG = 0.7
const UNIT_SCALE = 0x80000000
const PERCENT = 100
const RECALL_RANGE = { min: 0, max: PERCENT }
const DIFFICULTY_RANGE = { min: 1, max: 10 }
const MIX_SHIFT_WIDE = 16
const MIX_SHIFT_NARROW = 13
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
      stats: tileStatsOf(card, scheduler, reading.at)
    }
  })
}

export function tileStatsOf(card: Card, scheduler: FSRS, at: Date): TileStats {
  const review = card.review

  if (!review || TypeConvert.state(review.state) === State.New) return { kind: 'new' }

  const recall = recallChanceOf(card, scheduler, at)
  const difficulty = difficultyOf(card)

  return {
    kind: 'known',
    recall: recall === undefined ? null : clampRound(recall * PERCENT, RECALL_RANGE),
    difficulty: difficulty === undefined ? null : clampRound(difficulty, DIFFICULTY_RANGE)
  }
}

export function tileTiltOf(card_id: number): number {
  const hash = fmix32(card_id)
  const unit = (hash >>> 1) / UNIT_SCALE
  const magnitude = MIN_TILT_DEG + TILT_SPAN_DEG * unit

  return hash & 1 ? -magnitude : magnitude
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

function fmix32(seed: number): number {
  let hash = seed | 0

  hash ^= hash >>> MIX_SHIFT_WIDE
  hash = Math.imul(hash, MIX_FIRST)
  hash ^= hash >>> MIX_SHIFT_NARROW
  hash = Math.imul(hash, MIX_SECOND)
  hash ^= hash >>> MIX_SHIFT_WIDE

  return hash >>> 0
}

function clampRound(value: number, { min, max }: Range): number {
  const rounded = Math.round(value)
  const floored = Math.max(min, rounded)

  return Math.min(max, floored)
}
