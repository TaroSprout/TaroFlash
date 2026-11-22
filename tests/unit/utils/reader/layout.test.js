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
      primary_padding: { top: 32, left: 32, right: 0 },
      secondary_padding: { top: 32, left: 0, right: 32 },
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
      right: 20
    })
    expect(layout({ width: 600, screen: 'sm' }).primary_padding).toEqual({
      top: 80,
      left: 56,
      right: 56
    })
    expect(layout({ width: 600, screen: 'lg' }).primary_padding).toEqual({
      top: 80,
      left: 80,
      right: 80
    })
  })

  test('a two-page spread keeps only the outer margins, the gutter running to the spine', () => {
    const spec = layout({ width: 1000, screen: 'md' })
    expect(spec.primary_padding).toEqual({ top: 80, left: 56, right: 0 })
    expect(spec.secondary_padding).toEqual({ top: 80, left: 0, right: 56 })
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
      full_height: 720,
      reduced_height: 608
    })
    expect(layout({ height: 800, screen: 'base' })).toMatchObject({
      full_height: 768,
      reduced_height: 692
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
    expect(spec.band_max).toBe(Math.round(801 * 0.5) - spec.controls_h)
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
    expect(paddingStyle({ top: 32, left: 20, right: 0 }, 'var(--x)')).toEqual({
      paddingTop: '32px',
      paddingRight: '0px',
      paddingBottom: 'var(--x)',
      paddingLeft: '20px'
    })
  })
})

describe('dockStyle and readerVars', () => {
  test('the dock is as wide as the page and inset by the primary margins', () => {
    const spec = layout({ width: 1000, screen: 'lg' })

    expect(dockStyle(spec)).toEqual({
      width: `${spec.page_width}px`,
      paddingLeft: `${spec.primary_padding.left}px`,
      paddingRight: `${spec.primary_padding.right}px`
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
      `--reader-controls-h: ${spec.controls_h}px; --reader-feather: ${spec.feather}px`
    )
  })
})
