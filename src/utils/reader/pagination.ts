export type MeasuredWord = {
  index: number
  paragraph_index: number
  top: number
  bottom: number
}

export type PaginationInput = {
  words: MeasuredWord[]
  split_mode: boolean
  two_page: boolean
  reduced_height: number
  full_height: number
  bandHeightAt: (word_index: number) => number
  band_max: number
}

export type AnchoredPaginationInput = PaginationInput & {
  anchor_word: number
}

export type PageRange = {
  start: number
  end: number
  footprint: number
  empty: boolean
}

export type PaginationResult = {
  cuts: number[]
  footprints: number[]
  word_page: Map<number, number>
}

export type AnchoredPaginationResult = {
  pages: PageRange[]
  footprints: number[]
  word_page: Map<number, number>
  anchor_page: number
}

type Budgets = {
  bandFor: (primary: boolean, word_index: number) => number
  baseBudget: (primary: boolean) => number
  bandOnly: (primary: boolean, word: MeasuredWord, band: number) => boolean
}

type OpenPage = {
  start: number
  primary: boolean
  top: number
  band: number
}

function budgetsOf(input: PaginationInput): Budgets {
  const { split_mode, two_page, reduced_height, full_height, bandHeightAt, band_max } = input

  const bandFor = (primary: boolean, word_index: number) => {
    if (!split_mode || !primary) return 0

    return Math.min(band_max, bandHeightAt(word_index))
  }

  const baseBudget = (primary: boolean) => (primary ? reduced_height : full_height)

  const bandOnly = (primary: boolean, word: MeasuredWord, band: number) =>
    two_page && primary && band > 0 && word.bottom - word.top > reduced_height - band

  return { bandFor, baseBudget, bandOnly }
}

function openPage(
  input: PaginationInput,
  budgets: Budgets,
  pages: PageRange[],
  start: number,
  primaryAt: (offset: number) => boolean
): OpenPage {
  const word = input.words[start]
  const primary = primaryAt(pages.length)
  const band = budgets.bandFor(primary, word.index)

  if (!budgets.bandOnly(primary, word, band)) return { start, primary, top: word.top, band }

  pages.push({ start, end: start, footprint: input.reduced_height, empty: false })
  return openPage(input, budgets, pages, start, primaryAt)
}

function walkForward(
  input: PaginationInput,
  from: number,
  primaryAt: (offset: number) => boolean
): PageRange[] {
  const { words } = input
  const budgets = budgetsOf(input)

  const pages: PageRange[] = []
  let page = openPage(input, budgets, pages, from, primaryAt)

  for (let i = from + 1; i < words.length; i++) {
    const word = words[i]
    const band = budgets.bandFor(page.primary, word.index)
    const prospective = Math.max(page.band, band)

    if (word.bottom - page.top <= budgets.baseBudget(page.primary) - prospective) {
      page.band = prospective
      continue
    }

    pages.push({ start: page.start, end: i, footprint: page.band, empty: false })
    page = openPage(input, budgets, pages, i, primaryAt)
  }

  pages.push({ start: page.start, end: words.length, footprint: page.band, empty: false })

  return pages
}

function packBackwardPage(
  input: PaginationInput,
  budgets: Budgets,
  last: number,
  primary: boolean
): { start: number; band: number } {
  const { words } = input
  const page_bottom = words[last].bottom
  const paired = words[last + 1]
  const paired_band = paired ? budgets.bandFor(primary, paired.index) : 0

  if (paired && budgets.bandOnly(primary, paired, paired_band)) {
    return { start: last + 1, band: input.reduced_height }
  }

  const cap = backwardBandCap(input, budgets, words[last], primary)
  const own = budgets.bandFor(primary, words[last].index)

  let start = last
  let band = Math.min(cap, own)

  for (let j = last - 1; j >= 0; j--) {
    const widest = Math.max(band, budgets.bandFor(primary, words[j].index))
    const candidate = Math.min(cap, widest)
    if (page_bottom - words[j].top > budgets.baseBudget(primary) - candidate) break

    start = j
    band = candidate
  }

  return { start, band }
}

function backwardBandCap(
  input: PaginationInput,
  budgets: Budgets,
  last_word: MeasuredWord,
  primary: boolean
): number {
  const own = budgets.bandFor(primary, last_word.index)

  if (!budgets.bandOnly(primary, last_word, own)) return input.band_max

  return Math.max(0, input.reduced_height - (last_word.bottom - last_word.top))
}

// Pack the words before `before` into pages from the bottom up, nearest page to
// the anchor first. `primaryAt` reports parity by distance from the anchor (1 is
// the page immediately before it). Returns the pages in ascending reading order.
function walkBackward(
  input: PaginationInput,
  before: number,
  primaryAt: (distance: number) => boolean
): PageRange[] {
  const budgets = budgetsOf(input)

  const reversed: PageRange[] = []

  let end = before
  let distance = 1

  while (end > 0) {
    const primary = primaryAt(distance)
    const { start, band } = packBackwardPage(input, budgets, end - 1, primary)

    reversed.push({ start, end, footprint: band, empty: false })
    end = start
    distance += 1
  }

  return reversed.reverse()
}

function anchorPosition(words: MeasuredWord[], anchor_word: number): number {
  if (words.length === 0) return 0

  const found = words.findIndex((w) => w.index >= anchor_word)

  if (found < 0) return 0

  return found
}

function indexPages(
  words: MeasuredWord[],
  pages: PageRange[]
): { footprints: number[]; word_page: Map<number, number> } {
  const footprints: number[] = []
  const word_page = new Map<number, number>()

  pages.forEach((page, page_index) => {
    footprints[page_index] = page.footprint

    for (let i = page.start; i < page.end; i++) {
      word_page.set(words[i].index, page_index)
    }
  })

  return { footprints, word_page }
}

// Assemble pages outward from the reading position rather than front-to-back:
// the anchor word begins a fresh primary page (the resume page), pages fill
// forward against the height budget, and earlier pages pack backward. The anchor
// page keeps a fixed primary parity so its budget — and therefore its word range
// — never shifts as earlier pages arrive, which is what lets the strip reveal it
// once and never reflow it. In two-page mode an odd backward count pads a blank
// leading page so the anchor still renders as a left page.
export function foldAnchored(input: AnchoredPaginationInput): AnchoredPaginationResult {
  const { words, two_page, anchor_word } = input

  if (words.length === 0) {
    return { pages: [], footprints: [], word_page: new Map(), anchor_page: 0 }
  }

  const anchor = anchorPosition(words, anchor_word)

  const forward = walkForward(input, anchor, (offset) => !two_page || offset % 2 === 0)
  const backward = walkBackward(input, anchor, (distance) => !two_page || distance % 2 === 0)

  const pages = [...backward, ...forward]
  let anchor_page = backward.length

  if (two_page && backward.length % 2 === 1) {
    pages.unshift({ start: 0, end: 0, footprint: 0, empty: true })
    anchor_page += 1
  }

  const { footprints, word_page } = indexPages(words, pages)

  return { pages, footprints, word_page, anchor_page }
}

export function computePagination(input: PaginationInput): PaginationResult {
  const { words, two_page } = input

  if (words.length === 0) {
    return { cuts: [], footprints: [], word_page: new Map() }
  }

  const pages = walkForward(input, 0, (offset) => !two_page || offset % 2 === 0)

  const cuts = pages.slice(1).map((page) => page.start)
  const { footprints, word_page } = indexPages(words, pages)

  return { cuts, footprints, word_page }
}

export function pageIndexOfWord(word_page: Map<number, number>, word_index: number): number {
  return word_page.get(word_index) ?? -1
}
