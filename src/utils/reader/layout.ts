import { pageWidth, SPREAD_GAP } from './spread'

export type ReaderTextSize = 'small' | 'medium' | 'large'

// The widest breakpoint the window reaches: `base` is below sm.
export type ReaderScreen = 'base' | 'sm' | 'md' | 'lg'

export type ReaderMode = 'phone' | 'desktop'

export type ReaderControlsMode = 'full' | 'scrubber'

export type ReaderType = {
  // The page's base text size and line height; the line height leaves room for the reading.
  text: string
  // The reading (pinyin, furigana) above each word.
  reading: string
  // Pulls a reading wider than its word in over its neighbours.
  reading_inset: string
  // The text's font size in px, as the theme sets it.
  size: number
}

// Padding round a page's text, in px.
export type PagePadding = { top: number; left: number; right: number; bottom: number }

export type ReaderLayout = {
  // Everything that changes how a paragraph wraps: a measure is reusable under the same key.
  key: string
  mode: ReaderMode
  // A short landscape screen: tighter padding and the phone's type, to fit more lines.
  compact: boolean
  two_page: boolean
  // One page's width, padding included.
  page_width: number
  // The page carrying the band and controls; a single page's only page.
  primary_padding: PagePadding
  // The right-hand page of a two-page spread.
  secondary_padding: PagePadding
  type: ReaderType
  // The track's times beside it, or under it where the dock is too narrow for both.
  scrubber: 'inline' | 'stacked'
  controls: ReaderControlsMode
  // The controls' height, and the fade between them and the text above (px).
  controls_h: number
  controls_foot: number
  feather: number
  band_max: number
  // The width a page's text wraps in.
  measure_width: number
  // A page's text height with nothing below it, and with the controls below it.
  full_height: number
  reduced_height: number
}

export type ReaderLayoutInput = {
  // The reader viewport's committed size.
  width: number
  height: number
  screen: ReaderScreen
  text_size: ReaderTextSize
  // The root font size, px.
  rem?: number
  safe_bottom?: number
  side_dock?: boolean
}

const SINGLE_PAGE_CHROME_SHARE = 0.5

const CONTROLS_H_REM = 3.5
const SCRUBBER_ONLY_H_REM = 1
const TRACK_H_REM = 0.625
const TIMES_GAP_REM = 0.25
const TIMES_LINE_H = 23
const FEATHER_REM: Record<ReaderMode, number> = { phone: 1.25, desktop: 3.5 }

const PAGE_TOP: Record<ReaderScreen, number> = { base: 32, sm: 80, md: 80, lg: 80 }
// The page's outer margin; a two-page spread drops the inner one so the gutter runs to the spine.
const PAGE_X: Record<ReaderScreen, number> = { base: 20, sm: 56, md: 56, lg: 80 }

// A viewport this short from sm to md is a phone or foldable on its side.
const COMPACT_MAX_HEIGHT = 640
const COMPACT_TOP = 32
const COMPACT_X = 32

// Below this dock width (px) the times move under the track, leaving it room to scrub.
const INLINE_SCRUBBER_MIN_WIDTH = 440

// Two pages only when each holds at least this many characters a line at its text size.
const TWO_PAGE_MIN_CHARS = 12

// One scale on a phone and one from sm up, each on a 2.5 line height.
const READER_TYPES: Record<ReaderTextSize, { base: ReaderType; sm: ReaderType }> = {
  small: {
    base: {
      text: 'text-2xl leading-[2.5]',
      reading: 'text-[10px]',
      reading_inset: '-mx-[0.1em]',
      size: 20
    },
    sm: {
      text: 'text-3xl leading-[2.5]',
      reading: 'text-sm',
      reading_inset: '-mx-[0.2em]',
      size: 24
    }
  },
  medium: {
    base: {
      text: 'text-3xl leading-[2.5]',
      reading: 'text-sm',
      reading_inset: '-mx-[0.1em]',
      size: 24
    },
    sm: {
      text: 'text-4xl leading-[2.5]',
      reading: 'text-base',
      reading_inset: '-mx-[0.2em]',
      size: 30
    }
  },
  large: {
    base: {
      text: 'text-4xl leading-[2.5]',
      reading: 'text-base',
      reading_inset: '-mx-[0.1em]',
      size: 30
    },
    sm: {
      text: 'text-6xl leading-[2.5]',
      reading: 'text-lg',
      reading_inset: '-mx-[0.2em]',
      size: 40
    }
  }
}

/**
 * The reader's whole page geometry for one viewport, window and text size: whether
 * it reads as a phone or a desktop, one page or two, each page's padding and type,
 * and the heights a page's text fills. The single place these are decided; the
 * reader and its children read them off this spec.
 *
 * A short landscape screen reads compact: tighter padding and the phone's type, so
 * a page fits more lines. It splits into two pages once each would still hold
 * TWO_PAGE_MIN_CHARS a line, the inner margin dropped at the spine.
 */
export function readerLayout(input: ReaderLayoutInput): ReaderLayout {
  const { width, height, screen, text_size, rem = 16, safe_bottom = 0, side_dock = false } = input

  const mode: ReaderMode = screen === 'base' || screen === 'sm' ? 'phone' : 'desktop'
  const compact = (screen === 'sm' || screen === 'md') && height > 0 && height < COMPACT_MAX_HEIGHT

  const top = compact ? COMPACT_TOP : PAGE_TOP[screen]
  const x = compact ? COMPACT_X : PAGE_X[screen]
  const bottom = Math.max(0, top - safe_bottom)

  const scale = READER_TYPES[text_size] ?? READER_TYPES.medium
  const type = screen === 'base' || compact ? scale.base : scale.sm

  const two_page =
    screen !== 'base' && (width - SPREAD_GAP) / 2 - x >= TWO_PAGE_MIN_CHARS * type.size
  const page_width = pageWidth(width, two_page)

  const primary_padding = { top, left: x, right: two_page ? 0 : x, bottom }
  const secondary_padding = { top, left: 0, right: x, bottom }

  const controls: ReaderControlsMode = side_dock ? 'scrubber' : 'full'
  const controls_h = (side_dock ? SCRUBBER_ONLY_H_REM : CONTROLS_H_REM) * rem
  const feather = FEATHER_REM[compact ? 'phone' : mode] * rem

  // Whole px, as the browser reports a box's size.
  const measure_width = Math.max(
    0,
    Math.round(page_width - primary_padding.left - primary_padding.right)
  )
  const scrubber = inlineScrubber(mode, measure_width, side_dock) ? 'inline' : 'stacked'
  const controls_foot = scrubber === 'stacked' ? stackedTimesOverhang(controls_h, rem) : 0
  const dock_base = controls_h + controls_foot + bottom

  const full_height = Math.max(0, Math.round(height - top - bottom))
  const reduced_height = Math.max(0, Math.round(height - top - dock_base - feather))
  const single_share = Math.round(height * SINGLE_PAGE_CHROME_SHARE)
  const single_band_max = Math.max(0, single_share - dock_base)

  return {
    key: [measure_width, type.text, type.reading, type.reading_inset].join('|'),
    mode,
    compact,
    two_page,
    page_width,
    primary_padding,
    secondary_padding,
    type,
    scrubber,
    controls,
    controls_h,
    controls_foot,
    feather,
    band_max: two_page ? reduced_height : single_band_max,
    measure_width,
    full_height,
    reduced_height
  }
}

function inlineScrubber(mode: ReaderMode, measure_width: number, side_dock: boolean): boolean {
  if (side_dock) return false

  return mode === 'desktop' && measure_width >= INLINE_SCRUBBER_MIN_WIDTH
}

function stackedTimesOverhang(controls_h: number, rem: number): number {
  const below_centre = (TRACK_H_REM / 2 + TIMES_GAP_REM) * rem + TIMES_LINE_H
  const overhang = Math.ceil(below_centre - controls_h / 2)

  return Math.max(0, overhang)
}

// The reader's frame below the nav, shared by the reader and its skeleton so the
// skeleton's viewport is the reader's to the pixel. On a short sm-to-md window it drops
// the app's side gutter but keeps the safe-area inset: the compact pages' own margins
// already hold the text off the edges, and the width it frees is what lets a phone on its
// side split into two pages.
// A media query rather than the layout, so the gutter is right at first paint and never
// changes the viewport the layout is measured from.
export const READER_BOX_CLASS =
  'flex flex-col overflow-hidden bg-surface pb-safe-0 content-sm:max-content-lg:[@media(height<40rem)]:pl-[env(safe-area-inset-left)] content-sm:max-content-lg:[@media(height<40rem)]:not-dock-lane-os:pr-[env(safe-area-inset-right)]'

export const READER_FRAME_CLASS = `h-[calc(100dvh-var(--header-height))] w-full side-dock:w-[calc(100%+var(--dock-axis)-var(--bottom-dock-key-height)/2-var(--side-dock-pad))] ${READER_BOX_CLASS}`

/** The controls dock under the primary page: its width, inset by the page's own margins. */
export function dockStyle(layout: ReaderLayout) {
  return {
    width: `${layout.page_width}px`,
    paddingLeft: `${layout.primary_padding.left}px`,
    paddingRight: `${layout.primary_padding.right}px`,
    paddingBottom: `${layout.primary_padding.bottom}px`
  }
}

/** The custom properties the reader's pages and dock size themselves from. */
export function readerVars(layout: ReaderLayout) {
  return `--reader-controls-h: ${layout.controls_h}px; --reader-controls-foot: ${layout.controls_foot}px; --reader-feather: ${layout.feather}px`
}

/** A page's padding as an inline style. */
export function paddingStyle(padding: PagePadding, above_bottom = '0px') {
  return {
    paddingTop: `${padding.top}px`,
    paddingRight: `${padding.right}px`,
    paddingBottom: `calc(${padding.bottom}px + ${above_bottom})`,
    paddingLeft: `${padding.left}px`
  }
}
