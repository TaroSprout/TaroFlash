import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { POWERUP_DIVISIONS } from '@/components/items/powerup-card/types'
import { PowerupCard } from '@tests/support/components/items/powerup-card/powerup-card.js'

const INKS = {
  blue: { base: '#11b7d4', deep: '#0a7588' },
  purple: { base: '#ad89d8', deep: '#675694' },
  pink: { base: '#f388a5', deep: '#d4577a' },
  green: { base: '#89b197', deep: '#467d60' },
  teal: { base: '#14a690', deep: '#0b7566' },
  orange: { base: '#cf6e19', deep: '#9a4c0c' },
  red: { base: '#e66061', deep: '#ad3a3c' }
}

const ICON_SIZES = {
  horizon: { small: 13.25, large: 58.95 },
  'vertical-mirror': { small: 17.14, large: 77.25 },
  'concentric-rings': { small: 16.3, large: 65.05 },
  'cropped-disc': { small: 19.36, large: 85.38 },
  'chevron-field': { small: 17.32, large: 71.15 },
  zigzag: { small: 22.42, large: 91.48 },
  'throw-arc': { small: 15, large: 60 },
  wave: { small: 22.42, large: 91.48 }
}

let card

function mountCard({ width = 280, division = 'horizon', palette = 'teal' } = {}) {
  card = PowerupCard.mount({
    props: { division, palette, icon: 'stopwatch' },
    attrs: { style: { width: `${width}px` } },
    attachTo: document.body
  })

  return card
}

function px(value) {
  return parseFloat(value)
}

afterEach(() => {
  card?.unmount()
  card = undefined
})

describe('powerup-card frame', () => {
  test('a shop-sized card has a 16px white border and 61.6 / 45.6 radii', () => {
    mountCard({ width: 280 })

    const face = getComputedStyle(card.face.element)
    const panel = getComputedStyle(card.panel.element)

    expect(px(face.paddingTop)).toBeCloseTo(16)
    expect(face.backgroundColor).toBe('rgb(255, 255, 255)')
    expect(px(face.borderTopLeftRadius)).toBeCloseTo(61.6)
    expect(px(panel.borderTopLeftRadius)).toBeCloseTo(45.6)
  })

  test('a loadout-sized card has a 6px border and 14.08 / 8.08 radii', () => {
    mountCard({ width: 64 })

    const face = getComputedStyle(card.face.element)
    const panel = getComputedStyle(card.panel.element)

    expect(px(face.paddingTop)).toBeCloseTo(6)
    expect(px(face.borderTopLeftRadius)).toBeCloseTo(14.08)
    expect(px(panel.borderTopLeftRadius)).toBeCloseTo(8.08)
  })
})

const INK_CASES = ['light', 'dark'].flatMap((mode) =>
  Object.entries(INKS).map(([palette, ink]) => [mode, palette, ink])
)

describe('powerup-card inks', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-mode')
  })

  test.each(INK_CASES)('in %s mode, %s resolves its base and deep shades', (mode, palette, ink) => {
    document.documentElement.setAttribute('data-mode', mode)
    mountCard({ palette })

    const face = getComputedStyle(card.face.element)

    expect(face.getPropertyValue('--pu-base').trim()).toBe(ink.base)
    expect(face.getPropertyValue('--pu-deep').trim()).toBe(ink.deep)
  })
})

describe('powerup-card divisions', () => {
  test.each(POWERUP_DIVISIONS)('%s paints exactly one yellow shape', (division) => {
    mountCard({ division })

    expect(card.suns).toHaveLength(1)
  })

  test.each(POWERUP_DIVISIONS)('%s sizes its icon to the loadout target', (division) => {
    mountCard({ width: 64, division })

    expect(card.icons.length).toBeGreaterThan(0)
    for (const icon of card.icons) {
      expect(icon.element.getBoundingClientRect().width).toBeCloseTo(ICON_SIZES[division].small, 1)
    }
  })

  test.each(POWERUP_DIVISIONS)('%s sizes its icon to the shop target', (division) => {
    mountCard({ width: 280, division })

    expect(card.icons.length).toBeGreaterThan(0)
    for (const icon of card.icons) {
      expect(icon.element.getBoundingClientRect().width).toBeCloseTo(ICON_SIZES[division].large, 1)
    }
  })
})

describe('powerup-card wave', () => {
  test('carves its yellow band with a wave edge', () => {
    mountCard({ division: 'wave' })

    const sun = getComputedStyle(card.suns[0].element)

    expect(sun.maskImage).toContain('radial-gradient')
  })
})

describe('powerup-card resting pose', () => {
  test('sits flat with no shadow offset unless a host asks for one', () => {
    mountCard()

    const face = getComputedStyle(card.face.element)

    expect(face.rotate).toBe('none')
    expect(face.boxShadow).toMatch(/ 0px 0px 0px 0px$/)
  })
})
