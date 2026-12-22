import { FSRS, generatorParameters, type Steps } from 'ts-fsrs'
import { FSRS_MAX_INTERVAL, HAND_SIZE, NEW_CARD_SLOTS } from '@/utils/review-pacing/defaults'
import type { FaceSide, RolledSides } from './session-record-types'

export type DeckAppearance = {
  cover_config?: DeckCover
  card_attributes?: DeckCardAttributes
}

export type DeckIndex = {
  appearanceFor: (deck_id?: string) => DeckAppearance
  startingSideFor: (deck_id?: string) => CardStartingSide
  shuffleFor: (deck_id?: string) => boolean
  covers: DeckCover[]
}

export type QueueDraft = {
  cards: Card[]
  sides: RolledSides
}

type ResolvedDeck = {
  appearance: DeckAppearance
  starting_side: CardStartingSide
  shuffle: boolean
}

type Random = () => number

const DAY_MS = 86_400_000

const DESIRED_RETENTION = 0.9
const LEARNING_STEPS: Steps = ['1m', '10m']
const RELEARNING_STEPS: Steps = ['10m']

const SCHEDULER_PARAMETERS = generatorParameters({
  enable_fuzz: true,
  request_retention: DESIRED_RETENTION,
  learning_steps: LEARNING_STEPS,
  relearning_steps: RELEARNING_STEPS,
  maximum_interval: FSRS_MAX_INTERVAL
})

export const SCHEDULER = new FSRS(SCHEDULER_PARAMETERS)

const indexes = new WeakMap<readonly SessionDeck[], DeckIndex>()

export function indexDecks(decks: readonly SessionDeck[]): DeckIndex {
  const cached = indexes.get(decks)

  if (cached) return cached

  const index = buildIndex(decks)
  indexes.set(decks, index)

  return index
}

export function coverPathsOf(
  cards: readonly Pick<Card, 'deck_id'>[],
  decks: readonly Pick<SessionDeck, 'id' | 'cover_config'>[]
): string[] {
  const entries = decks.map((deck) => [deck.id, deck.cover_config?.image_path] as const)
  const by_deck = new Map(entries)
  const paths = cards.flatMap((card) =>
    card.deck_id === undefined ? [] : (by_deck.get(card.deck_id) ?? [])
  )

  return [...new Set(paths)]
}

export function draftQueue(
  cards: Card[],
  top_up: Card[],
  index: DeckIndex,
  random: Random,
  now: Date
): QueueDraft {
  const ordered = orderCards(cards, index, random)
  const pile = selectHand(ordered, now)
  const hand = scatterTopUp(pile, top_up, random)
  const sides = rollSides(hand, index.startingSideFor, random)

  return { cards: hand, sides }
}

function scatterTopUp(pile: Card[], top_up: Card[], random: Random): Card[] {
  const open_slots = top_up.slice(0, HAND_SIZE - pile.length)
  const extra = fisherYates(open_slots, random)

  if (!extra.length) return pile

  return randomMerge([pile, extra], random)
}

function selectHand(cards: Card[], now: Date): Card[] {
  const fresh = cards.filter((card) => !card.review)
  const reviews = cards.filter((card) => !!card.review)
  const new_reserved = Math.min(fresh.length, NEW_CARD_SLOTS)
  const review_take = Math.min(reviews.length, HAND_SIZE - new_reserved)
  const new_take = Math.min(fresh.length, HAND_SIZE - review_take)
  const ranked = byLowestRecall(reviews, now)
  const kept_reviews = ranked.slice(0, review_take)
  const kept_new = fresh.slice(0, new_take)
  const kept = new Set([...kept_reviews, ...kept_new])

  return cards.filter((card) => kept.has(card))
}

function byLowestRecall(reviews: Card[], now: Date): Card[] {
  const ratios = new Map<Card, number | null>()
  for (const card of reviews) {
    const ratio = elapsedStabilityRatio(card, now)
    ratios.set(card, ratio)
  }

  return [...reviews].sort((a, b) => {
    const ratio_a = ratios.get(a) ?? null
    const ratio_b = ratios.get(b) ?? null

    return compareRatios(ratio_a, ratio_b)
  })
}

function compareRatios(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0

  if (a == null) return -1

  if (b == null) return 1

  return b - a
}

function elapsedStabilityRatio(card: Card, now: Date): number | null {
  const review = card.review

  if (!review?.last_review || !(review.stability > 0)) return null

  const last_review_ms = new Date(review.last_review).getTime()
  const elapsed_days = Math.max(0, (now.getTime() - last_review_ms) / DAY_MS)

  return elapsed_days / review.stability
}

function buildIndex(decks: readonly SessionDeck[]): DeckIndex {
  const by_deck = new Map<string, ResolvedDeck>()
  for (const deck of decks) {
    const resolved = resolveDeck(deck)
    by_deck.set(deck.id, resolved)
  }

  const covers = decks
    .map((deck) => deck.cover_config)
    .filter((cover): cover is DeckCover => !!cover)

  const lookup = (deck_id?: string) => (deck_id != null ? by_deck.get(deck_id) : undefined)

  return {
    appearanceFor: (id) => lookup(id)?.appearance || {},
    startingSideFor: (id) => lookup(id)?.starting_side || 'front',
    shuffleFor: (id) => lookup(id)?.shuffle || false,
    covers
  }
}

function resolveDeck(deck: SessionDeck): ResolvedDeck {
  return {
    appearance: { cover_config: deck.cover_config, card_attributes: deck.card_attributes },
    starting_side: deck.starting_side,
    shuffle: deck.shuffle
  }
}

function orderCards(cards: Card[], index: DeckIndex, random: Random): Card[] {
  const groups = groupByDeck(cards).map((group) =>
    index.shuffleFor(group[0]?.deck_id) ? fisherYates(group, random) : group
  )

  return randomMerge(groups, random)
}

function rollSides(
  cards: readonly Card[],
  startingSideFor: DeckIndex['startingSideFor'],
  random: Random
): RolledSides {
  const rolled: Record<number, FaceSide> = {}

  for (const card of cards) {
    if (startingSideFor(card.deck_id) === 'random')
      rolled[card.id] = random() < 0.5 ? 'front' : 'back'
  }

  return rolled
}

function fisherYates<T>(items: T[], random: Random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function groupByDeck(cards: Card[]): Card[][] {
  const groups = new Map<string | undefined, Card[]>()
  for (const card of cards) {
    const group = groups.get(card.deck_id)
    if (group) group.push(card)
    else groups.set(card.deck_id, [card])
  }
  return [...groups.values()]
}

function randomMerge(groups: Card[][], random: Random): Card[] {
  const deck_tokens = groups.flatMap((group, index) => group.map(() => index))
  const tokens = fisherYates(deck_tokens, random)
  const pointers = groups.map(() => 0)
  return tokens.map((index) => groups[index][pointers[index]++])
}
