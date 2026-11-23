import { describe, test, expect } from 'vite-plus/test'
import { readerLayout, paddingStyle, dockStyle, readerVars } from '@/utils/reader/layout'

function layout(overrides = {}) {
  return readerLayout({ width: 1000, height: 800, screen: 'lg', text_size: 'medium', ...overrides })
}

describe('readerLayout', () => {
  test('below md reads as a phone, from md up as a desktop', () => {
    expect(layout({ screen: 'base' }).mode).toBe('phone')
    expect(layout({ screen: 'sm' }).mode).toBe('phone')
    expect(layout({ screen: 'md' }).mode).toBe('desktop')
    expect(layout({ screen: 'lg' }).mode).toBe('desktop')
  })

  test('a viewport wide enough for two pages splits it at the spine', () => {
    const spec = layout({ width: 1000 })
    expect(spec.two_page).toBe(true)
    expect(spec.page_width).toBe(480)
  })

  test('splits into two pages only while each holds 12 characters a line', () => {
    // md, medium (30px): each page needs 360px of text past its 56px outer margin.
    expect(layout({ width: 872, screen: 'md' }).two_page).toBe(true)
    expect(layout({ width: 871, screen: 'md' }).two_page).toBe(false)
    // Larger text needs a wider viewport for the same split.
    expect(layout({ width: 1000, screen: 'lg', text_size: 'large' }).two_page).toBe(false)
  })

  test('a phone never splits, however small its text', () => {
    expect(layout({ width: 639, screen: 'base', text_size: 'small' }).two_page).toBe(false)
  })

  test('a short sm-to-md viewport reads compact: tight padding, phone type and feather', () => {
    const spec = layout({ width: 778, height: 502, screen: 'md' })
    expect(spec).toMatchObject({
      compact: true,
      two_page: true,
      feather: 20,
      primary_padding: { top: 32, left: 32, right: 0, bottom: 32 },
      secondary_padding: { top: 32, left: 0, right: 32, bottom: 32 },
      measure_width: 337
    })
    expect(spec.type.text).toBe('text-3xl leading-[2.5]')
  })

  test('compact is for sm and md only, below 640px tall', () => {
    expect(layout({ height: 639, screen: 'sm' }).compact).toBe(true)
    expect(layout({ height: 640, screen: 'md' }).compact).toBe(false)
    expect(layout({ height: 500, screen: 'lg' }).compact).toBe(false)
    expect(layout({ height: 500, screen: 'base' }).compact).toBe(false)
    expect(layout({ height: 0, screen: 'md' }).compact).toBe(false)
  })

  test("the track's times sit beside it on a desktop dock 440px wide or more", () => {
    expect(layout({ width: 1000, screen: 'lg' }).scrubber).toBe('stacked')
    expect(layout({ width: 600, screen: 'lg' }).scrubber).toBe('inline')
  })

  test("the track's times sit under it on a phone, however wide", () => {
    expect(layout({ width: 600, screen: 'sm' }).scrubber).toBe('stacked')
  })

  test('a narrow viewport is one page its full width', () => {
    const spec = layout({ width: 600 })
    expect(spec.two_page).toBe(false)
    expect(spec.page_width).toBe(600)
  })

  test('a single page is padded symmetrically, per breakpoint', () => {
    expect(layout({ width: 600, screen: 'base' }).primary_padding).toEqual({
      top: 32,
      left: 20,
      right: 20,
      bottom: 32
    })
    expect(layout({ width: 600, screen: 'sm' }).primary_padding).toEqual({
      top: 80,
      left: 56,
      right: 56,
      bottom: 80
    })
    expect(layout({ width: 600, screen: 'lg' }).primary_padding).toEqual({
      top: 80,
      left: 80,
      right: 80,
      bottom: 80
    })
  })

  test('a two-page spread keeps only the outer margins, the gutter running to the spine', () => {
    const spec = layout({ width: 1000, screen: 'md' })
    expect(spec.primary_padding).toEqual({ top: 80, left: 56, right: 0, bottom: 80 })
    expect(spec.secondary_padding).toEqual({ top: 80, left: 0, right: 56, bottom: 80 })
  })

  test('text wraps in the primary page less its padding, in whole px', () => {
    expect(layout({ width: 1000, screen: 'lg' }).measure_width).toBe(400)
    expect(layout({ width: 600, screen: 'base' }).measure_width).toBe(560)
    // An odd viewport splits into half-px pages; the column rounds as the browser reports it.
    expect(layout({ width: 1001, screen: 'lg' }).measure_width).toBe(401)
  })

  test('the controls and the feather below them are rem-sized; the feather tightens on a phone', () => {
    expect(layout({ screen: 'lg' })).toMatchObject({ controls_h: 56, feather: 56 })
    expect(layout({ screen: 'sm' })).toMatchObject({ controls_h: 56, feather: 20 })
    expect(layout({ screen: 'sm', rem: 20 })).toMatchObject({ controls_h: 70, feather: 25 })
  })

  test("a page's text fills the viewport below its top padding, less the controls when reduced", () => {
    expect(layout({ height: 800, screen: 'lg' })).toMatchObject({
      full_height: 640,
      reduced_height: 524
    })
    expect(layout({ height: 800, screen: 'base' })).toMatchObject({
      full_height: 736,
      reduced_height: 656
    })
  })

  test('heights never go negative on a viewport not yet sized', () => {
    expect(layout({ width: 0, height: 0 })).toMatchObject({
      measure_width: 0,
      full_height: 0,
      reduced_height: 0
    })
  })

  test('on a single page the band and controls share at most half the viewport height', () => {
    const spec = layout({ width: 600, height: 801, screen: 'base' })

    expect(spec.two_page).toBe(false)
    const dock_base = spec.controls_h + spec.controls_foot + spec.primary_padding.bottom
    expect(spec.band_max).toBe(Math.round(801 * 0.5) - dock_base)
  })

  test('the dock keeps the same gap below it as the page keeps above', () => {
    expect(layout({ screen: 'base' }).primary_padding.bottom).toBe(32)
    expect(layout({ screen: 'lg' }).primary_padding.bottom).toBe(80)
    expect(layout({ height: 500, screen: 'md' }).primary_padding.bottom).toBe(32)
  })

  test('the page padding below the dock is what the bottom safe-area inset leaves of the page gap', () => {
    expect(layout({ screen: 'base', safe_bottom: 20 }).primary_padding.bottom).toBe(12)
    expect(layout({ screen: 'base', safe_bottom: 32 }).primary_padding.bottom).toBe(0)
    expect(layout({ screen: 'base', safe_bottom: 34 }).primary_padding.bottom).toBe(0)
    expect(layout({ screen: 'lg', safe_bottom: 34 }).primary_padding.bottom).toBe(46)
  })

  test('a bottom inset gives the text the room the dock padding no longer takes', () => {
    const plain = layout({ screen: 'base' })
    const notched = layout({ screen: 'base', safe_bottom: 20 })

    expect(notched.reduced_height).toBe(plain.reduced_height + 20)
    expect(notched.full_height).toBe(plain.full_height + 20)
  })

  test('stacked times hang below the controls row; inline ones do not', () => {
    expect(layout({ width: 1000, screen: 'lg' })).toMatchObject({
      scrubber: 'stacked',
      controls_foot: 4
    })
    expect(layout({ width: 600, screen: 'lg' })).toMatchObject({
      scrubber: 'inline',
      controls_foot: 0
    })
  })

  test('the stacked times overhang scales with the root font size and never goes negative', () => {
    expect(layout({ width: 1000, screen: 'lg', rem: 20 }).controls_foot).toBe(0)
    expect(layout({ width: 1000, screen: 'lg', rem: 12 }).controls_foot).toBe(9)
  })

  test('the stacked times overhang is taken off the reduced height and the single-page band', () => {
    const stacked = layout({ width: 600, screen: 'base' })
    const inline = layout({ width: 600, screen: 'lg' })

    expect(stacked.reduced_height).toBe(
      800 - 32 - (stacked.controls_h + stacked.controls_foot + 32) - stacked.feather
    )
    expect(inline.controls_foot).toBe(0)
  })

  test('in the side dock only the scrubber stays in the page, a rem tall and stacked', () => {
    const spec = layout({ width: 1000, screen: 'lg', side_dock: true })

    expect(spec).toMatchObject({ controls: 'scrubber', controls_h: 16, scrubber: 'stacked' })
    expect(layout({ width: 600, screen: 'lg', side_dock: true }).scrubber).toBe('stacked')
  })

  test('outside the side dock the page carries the full controls row', () => {
    expect(layout().controls).toBe('full')
    expect(layout({ side_dock: false }).controls_h).toBe(56)
  })

  test('the side dock scrubber height scales with the root font size', () => {
    expect(layout({ side_dock: true, rem: 20 }).controls_h).toBe(20)
  })

  test('the side dock frees the controls row height for the text', () => {
    const full = layout({ width: 1000, screen: 'lg' })
    const side = layout({ width: 1000, screen: 'lg', side_dock: true })

    expect(side.reduced_height).toBeGreaterThan(full.reduced_height)
    expect(side.full_height).toBe(full.full_height)
  })

  test('on two pages the band may grow to the reduced page height', () => {
    const spec = layout({ width: 1000, height: 800, screen: 'lg' })

    expect(spec.two_page).toBe(true)
    expect(spec.band_max).toBe(spec.reduced_height)
  })

  test('the single-page band allowance never goes negative on a short viewport', () => {
    expect(layout({ width: 600, height: 40, screen: 'base' }).band_max).toBe(0)
  })

  test('the type scale follows the text size, a step larger from sm up', () => {
    expect(layout({ screen: 'base', text_size: 'small' }).type).toEqual({
      text: 'text-2xl leading-[2.5]',
      reading: 'text-[10px]',
      reading_inset: '-mx-[0.1em]',
      size: 20
    })
    expect(layout({ screen: 'sm', text_size: 'large' }).type).toEqual({
      text: 'text-6xl leading-[2.5]',
      reading: 'text-lg',
      reading_inset: '-mx-[0.2em]',
      size: 40
    })
  })

  test('an unknown text size falls back to medium', () => {
    expect(layout({ text_size: 'huge' }).type).toEqual(layout({ text_size: 'medium' }).type)
  })

  test('the key changes with anything that rewraps a paragraph, and nothing else', () => {
    const base = layout()
    expect(layout({ height: 500 }).key).toBe(base.key)
    expect(layout({ width: 1100 }).key).not.toBe(base.key)
    expect(layout({ text_size: 'large' }).key).not.toBe(base.key)
    expect(layout({ screen: 'md' }).key).not.toBe(base.key)
  })
})

describe('paddingStyle', () => {
  test('spells a padding out as inline px', () => {
    expect(paddingStyle({ top: 32, left: 20, right: 0, bottom: 12 }, 'var(--x)')).toEqual({
      paddingTop: '32px',
      paddingRight: '0px',
      paddingBottom: 'calc(12px + var(--x))',
      paddingLeft: '20px'
    })
  })

  test('adds nothing above the bottom padding by default', () => {
    expect(paddingStyle({ top: 0, left: 0, right: 0, bottom: 12 }).paddingBottom).toBe(
      'calc(12px + 0px)'
    )
  })
})

describe('dockStyle and readerVars', () => {
  test('the dock is as wide as the page and inset by the primary margins', () => {
    const spec = layout({ width: 1000, screen: 'lg' })

    expect(dockStyle(spec)).toEqual({
      width: `${spec.page_width}px`,
      paddingLeft: `${spec.primary_padding.left}px`,
      paddingRight: `${spec.primary_padding.right}px`,
      paddingBottom: `${spec.primary_padding.bottom}px`
    })
  })

  test('a two-page spread drops the dock right inset to the spine', () => {
    expect(dockStyle(layout({ width: 1000 })).paddingRight).toBe('0px')
    const spec = layout({ width: 600, screen: 'md' })
    expect(dockStyle(spec).paddingRight).toBe(`${spec.primary_padding.right}px`)
  })

  test('the custom properties carry the controls height and the feather', () => {
    const spec = layout()

    expect(readerVars(spec)).toBe(
      `--reader-controls-h: ${spec.controls_h}px; --reader-controls-foot: ${spec.controls_foot}px; --reader-feather: ${spec.feather}px`
    )
  })
})
