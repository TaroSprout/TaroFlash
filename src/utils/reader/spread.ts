export const PAGE_WIDTH = 440
export const SPREAD_GAP = 40
export const TWO_PAGE_MIN_WIDTH = 2 * PAGE_WIDTH + SPREAD_GAP

export type SpreadSlot = {
  page_index: number
  primary: boolean
}

export function isTwoPage(viewport_width: number): boolean {
  return viewport_width >= TWO_PAGE_MIN_WIDTH
}

export function pageWidth(viewport_width: number, two_page: boolean): number {
  return two_page ? Math.max(0, (viewport_width - SPREAD_GAP) / 2) : viewport_width
}

export function spreadCount(page_count: number, two_page: boolean): number {
  if (page_count <= 0) return 0
  return two_page ? Math.ceil(page_count / 2) : page_count
}

export function spreadOfPage(page_index: number, two_page: boolean): number {
  if (page_index < 0) return 0
  return two_page ? Math.floor(page_index / 2) : page_index
}

export function slotsForSpread(
  spread: number,
  page_count: number,
  two_page: boolean
): SpreadSlot[] {
  if (!two_page) {
    return spread < page_count ? [{ page_index: spread, primary: true }] : []
  }

  const primary = spread * 2
  const secondary = spread * 2 + 1

  const slots: SpreadSlot[] = []
  if (primary < page_count) slots.push({ page_index: primary, primary: true })
  if (secondary < page_count) slots.push({ page_index: secondary, primary: false })

  return slots
}

type KeyedPage = {
  word_start_index: number
  empty: boolean
}

/**
 * The first word of each spread, in reading order: its primary page's, or the
 * secondary's when the primary is the blank page padding the book's start. A
 * spread's first word is its key — it stays the same when earlier pages are laid
 * out ahead of it, where its position in the list does not.
 */
export function spreadKeys(pages: KeyedPage[], two_page: boolean): number[] {
  const keys: number[] = []

  for (let spread = 0; spread < spreadCount(pages.length, two_page); spread++) {
    const first = two_page ? spread * 2 : spread
    const key = [pages[first], two_page ? pages[first + 1] : undefined].find(
      (page) => page && !page.empty
    )?.word_start_index
    keys.push(key ?? keys.at(-1) ?? -1)
  }

  return keys
}

/**
 * The position of the spread holding `word`: the last whose key is at or before
 * it. -1 when there are no spreads or the word comes before the first.
 */
export function spreadIndexOf(keys: number[], word: number): number {
  let lo = 0
  let hi = keys.length - 1
  let found = -1

  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (keys[mid] <= word) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  return found
}
