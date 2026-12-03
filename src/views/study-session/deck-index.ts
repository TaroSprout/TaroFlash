import { FSRS, generatorParameters, type Steps } from 'ts-fsrs'
import {
  DEFAULT_LEECH_THRESHOLD,
  FSRS_MAX_INTERVAL,
  HAND_SIZE
} from '@/utils/review-pacing/defaults'
import type { FaceSide, RolledSides } from './session-record-types'

export type DeckAppearance = {
  cover_config?: DeckCover
  card_attributes?: DeckCardAttributes
}

export type DeckIndex = {
  appearanceFor: (deck_id?: number) => DeckAppearance
  schedulerFor: (deck_id?: number) => FSRS
  startingSideFor: (deck_id?: number) => CardStartingSide
  thresholdFor: (deck_id?: number) => number
  shuffleFor: (deck_id?: number) => boolean
  covers: DeckCover[]
}

export type QueueDraft = {
  cards: Card[]
  sides: RolledSides
}

type ResolvedDeck = {
  appearance: DeckAppearance
  fsrs: FSRS
  starting_side: CardStartingSide
  threshold: number
  shuffle: boolean
}

type Random = () => number

const FALLBACK_PARAMETERS = generatorParameters({ enable_fuzz: true })

const FALLBACK_FSRS = new FSRS(FALLBACK_PARAMETERS)

const indexes = new WeakMap<readonly SessionDeck[], DeckIndex>()

export function indexDecks(decks: readonly SessionDeck[]): DeckIndex {
  const cached = indexes.get(decks)

  if (cached) return cached

  const index = buildIndex(decks)
  indexes.set(decks, index)

  return index
}

export function draftQueue(
  cards: Card[],
  top_up: Card[],
  index: DeckIndex,
  ordering: MultiDeckOrdering,
  random: Random
): QueueDraft {
  const pile = orderCards(cards, index, ordering, random).slice(0, HAND_SIZE)
  const hand = [...pile, ...top_up.slice(0, HAND_SIZE - pile.length)]
  const sides = rollSides(hand, index.startingSideFor, random)

  return { cards: hand, sides }
}

function buildIndex(decks: readonly SessionDeck[]): DeckIndex {
  const by_deck = new Map<number, ResolvedDeck>()
  for (const deck of decks) {
    const resolved = resolveDeck(deck)
    by_deck.set(deck.id, resolved)
  }

  const covers = decks
    .map((deck) => deck.cover_config)
    .filter((cover): cover is DeckCover => !!cover)

  const lookup = (deck_id?: number) => (deck_id != null ? by_deck.get(deck_id) : undefined)

  return {
    appearanceFor: (id) => lookup(id)?.appearance || {},
    schedulerFor: (id) => lookup(id)?.fsrs || FALLBACK_FSRS,
    startingSideFor: (id) => lookup(id)?.starting_side || 'front',
    thresholdFor: (id) => lookup(id)?.threshold ?? DEFAULT_LEECH_THRESHOLD,
    shuffleFor: (id) => lookup(id)?.shuffle || false,
    covers
  }
}

function buildScheduler(deck: SessionDeck): FSRS {
  const parameters = generatorParameters({
    enable_fuzz: true,
    learning_steps: deck.learning_steps as Steps,
    relearning_steps: deck.relearning_steps as Steps,
    request_retention: deck.desired_retention / 100,
    maximum_interval: deck.max_interval ?? FSRS_MAX_INTERVAL
  })

  return new FSRS(parameters)
}

function resolveDeck(deck: SessionDeck): ResolvedDeck {
  return {
    appearance: { cover_config: deck.cover_config, card_attributes: deck.card_attributes },
    fsrs: buildScheduler(deck),
    starting_side: deck.starting_side,
    threshold: deck.leech_threshold,
    shuffle: deck.shuffle
  }
}

function orderCards(
  cards: Card[],
  index: DeckIndex,
  ordering: MultiDeckOrdering,
  random: Random
): Card[] {
  const groups = groupByDeck(cards).map((group) =>
    index.shuffleFor(group[0]?.deck_id) ? fisherYates(group, random) : group
  )

  if (ordering === 'sequential') return groups.flat()
  if (ordering === 'even_spread') return evenSpread(groups)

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
  const groups = new Map<number | undefined, Card[]>()
  for (const card of cards) {
    const group = groups.get(card.deck_id)
    if (group) group.push(card)
    else groups.set(card.deck_id, [card])
  }
  return [...groups.values()]
}

function evenSpread(groups: Card[][]): Card[] {
  return groups
    .flatMap((group) => group.map((card, i) => ({ card, key: (i + 0.5) / group.length })))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.card)
}

function randomMerge(groups: Card[][], random: Random): Card[] {
  const deck_tokens = groups.flatMap((group, index) => group.map(() => index))
  const tokens = fisherYates(deck_tokens, random)
  const pointers = groups.map(() => 0)
  return tokens.map((index) => groups[index][pointers[index]++])
}
