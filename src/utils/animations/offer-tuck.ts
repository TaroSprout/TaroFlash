export type TuckCard = {
  card_id: string
  shift: number
  jitter_x: number
  tilt: number
}

export type TuckSize = {
  width: number
  height: number
}

export type Restack = {
  before: string[]
  after: string[]
}

type Pair = [number, number]

const DEGREES_PER_HALF_TURN = 180
const TUCK_SHARE = 0.5

export function tuckOffsets(
  cards: TuckCard[],
  restack: Restack,
  size: TuckSize
): Map<string, number> {
  const pairs = flippedPairs(cards, restack)
  const clearances = pairs.map((pair) => clearanceOf(cards, pair, size))
  const spread = Math.max(0, ...clearances) * TUCK_SHARE
  const middle = (cards.length - 1) / 2
  const paired = pairs.flat()
  const tucked = new Set(paired)
  const entries = cards
    .map((card, index) => [card.card_id, (index - middle) * spread, index] as const)
    .filter(([, , index]) => tucked.has(index))
    .map(([card_id, offset]) => [card_id, offset] as const)

  return new Map(entries)
}

function flippedPairs(cards: TuckCard[], restack: Restack): Pair[] {
  const indexes = cards.map((_, index) => index)
  const pairs = indexes.flatMap((i) => indexes.map((j): Pair => [i, j]))

  return pairs.filter(([i, j]) => j > i && flipped([cards[i].card_id, cards[j].card_id], restack))
}

function flipped([a, b]: [string, string], { before, after }: Restack): boolean {
  const was_below = before.indexOf(a) < before.indexOf(b)
  const is_below = after.indexOf(a) < after.indexOf(b)

  return was_below !== is_below
}

function clearanceOf(cards: TuckCard[], [i, j]: Pair, size: TuckSize): number {
  const gap = centerOf(cards[j], size) - centerOf(cards[i], size)
  const reach = halfExtentOf(cards[i], size) + halfExtentOf(cards[j], size)

  return (reach - gap) / (j - i)
}

function centerOf(card: TuckCard, { width }: TuckSize): number {
  return card.shift * width + card.jitter_x
}

function halfExtentOf(card: TuckCard, { width, height }: TuckSize): number {
  const radians = Math.abs((card.tilt * Math.PI) / DEGREES_PER_HALF_TURN)

  return (width * Math.cos(radians) + height * Math.sin(radians)) / 2
}
