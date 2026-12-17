import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { MoonCard } from '@tests/support/components/moon-card/moon-card.js'

const NAMES = {
  new_moon: 'New Moon',
  crescent: 'Crescent',
  full_moon: 'Full Moon',
  waning_moon: 'Waning Moon',
  eclipse: 'Eclipse',
  blue_moon: 'Blue Moon'
}

const ARC_ORDER = ['new_moon', 'crescent', 'full_moon', 'waning_moon', 'eclipse', 'blue_moon']

const DISC_COLOURS = {
  new_moon: { active: '#62569d', muted: '#5a4e92' },
  crescent: { active: '#62569d', muted: '#4a3f82' },
  full_moon: { active: '#fbc56f', muted: '#8a78b6' },
  waning_moon: { active: '#62569d', muted: '#4a3f82' },
  eclipse: { active: '#fbc56f', muted: '#8a78b6' },
  blue_moon: { active: '#11b7d4', muted: '#5f68aa' }
}

const HILL_COLOURS = ['#53478a', '#43386f', '#352b5f']

const WHITE = 'rgb(255, 255, 255)'

let cards = []

function mountCard({ moon = 'full_moon', width = 280 } = {}) {
  const card = MoonCard.mount({
    props: { moon },
    attrs: { style: { width: `${width}px` } },
    attachTo: document.body
  })
  cards.push(card)

  return card
}

function rgb(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))

  return `rgb(${r}, ${g}, ${b})`
}

function fillOf(wrapper) {
  return getComputedStyle(wrapper.element).fill
}

function widthOf(wrapper) {
  return wrapper.element.getBoundingClientRect().width
}

afterEach(() => {
  for (const card of cards) card.unmount()
  cards = []
  document.documentElement.removeAttribute('data-mode')
})

describe('moon-card name', () => {
  test.each(Object.entries(NAMES))('%s shows "%s" in white', (moon, name) => {
    const card = mountCard({ moon })

    expect(card.name.text()).toBe(name)
    expect(fillOf(card.name)).toBe(WHITE)
  })
})

describe('moon-card arc', () => {
  test.each(ARC_ORDER)('%s draws six arc moons in the mock order', (moon) => {
    const card = mountCard({ moon })

    expect(card.phases.map((phase) => phase.attributes('data-moon'))).toEqual(ARC_ORDER)
  })

  test.each(ARC_ORDER)('%s activates only its own arc moon, larger and in full colour', (moon) => {
    const card = mountCard({ moon })

    for (const phase of card.phases) {
      const key = phase.attributes('data-moon')
      const active = key === moon

      expect(phase.attributes('data-active')).toBe(String(active))
      expect(widthOf(card.disc(phase))).toBeCloseTo(active ? 22.5 : 15.75, 1)
      expect(fillOf(card.disc(phase))).toBe(rgb(DISC_COLOURS[key][active ? 'active' : 'muted']))
    }
  })
})

describe('moon-card frame', () => {
  test('a 280px card is 280×320 with a 61.6px radius', () => {
    const card = mountCard({ width: 280 })

    const box = card.face.element.getBoundingClientRect()

    expect(box.width).toBeCloseTo(280)
    expect(box.height).toBeCloseTo(320)
    expect(parseFloat(getComputedStyle(card.face.element).borderTopLeftRadius)).toBeCloseTo(61.6)
  })

  test('a 140px card halves the name and the active arc moon', () => {
    const large = mountCard({ width: 280 })
    const small = mountCard({ width: 140 })

    expect(widthOf(small.name)).toBeCloseTo(widthOf(large.name) / 2, 1)
    expect(widthOf(small.active_disc)).toBeCloseTo(widthOf(large.active_disc) / 2, 1)
  })

  test('the hills run to the left, right and bottom edges of the card', () => {
    const card = mountCard({ width: 280 })

    const face = card.face.element.getBoundingClientRect()
    const hills = card.hills.element.getBoundingClientRect()

    expect(hills.left).toBeCloseTo(face.left)
    expect(hills.right).toBeCloseTo(face.right)
    expect(hills.bottom).toBeCloseTo(face.bottom)
  })
})

describe('moon-card colours', () => {
  test.each(['light', 'dark'])(
    'in %s mode, sky, hills, arc and name keep fixed colours',
    (mode) => {
      document.documentElement.setAttribute('data-mode', mode)
      const card = mountCard({ moon: 'blue_moon' })

      expect(fillOf(card.sky)).toBe(rgb('#2e2757'))
      expect(card.hill_layers.map(fillOf)).toEqual(HILL_COLOURS.map(rgb))
      expect(fillOf(card.active_disc)).toBe(rgb('#11b7d4'))
      expect(fillOf(card.disc(card.phases[0]))).toBe(rgb('#5a4e92'))
      expect(fillOf(card.name)).toBe(WHITE)
    }
  )
})
