import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { CASH_OUT_DURATION, cashAward, payoutCashOut } from '@/utils/animations/payout-cash'

const DOWN = 300

const CASH_DROP = 0.2

const PAGE_DROP = 0.3

const STAGGER_SPAN = 0.12

const STACK = { count: 3, peek: 30, stage: 400 }

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function marked(parent, attribute, count) {
  return Array.from({ length: count }, () => {
    const el = document.createElement('div')
    el.setAttribute(attribute, '')
    parent.append(el)

    return el
  })
}

function payout({ drops = 2, fades = 1 } = {}) {
  const el = document.createElement('div')
  document.body.append(el)

  return {
    el,
    drops: marked(el, 'data-payout-drop', drops),
    fades: marked(el, 'data-payout-fade', fades)
  }
}

function reach() {
  return { down: DOWN }
}

function stepped(_stage, drop) {
  return { down: DOWN - Number(drop.dataset.top) }
}

describe('payoutCashOut', () => {
  test('drops every row and loot item past the bottom of the payout', () => {
    const { el, drops } = payout()

    payoutCashOut(el, { reach }).progress(1)

    for (const drop of drops) expect(gsap.getProperty(drop, 'y')).toBeGreaterThan(DOWN)
  })

  test('fades the loot heading and the footer out', () => {
    const { el, fades } = payout()

    payoutCashOut(el, { reach }).progress(1)

    expect(gsap.getProperty(fades[0], 'opacity')).toBe(0)
  })

  test('spreads the drops over one fixed stagger span, whatever the count', () => {
    const three = payoutCashOut(payout({ drops: 3 }).el, { reach })
    const six = payoutCashOut(payout({ drops: 6 }).el, { reach })

    expect(three.duration()).toBeCloseTo(PAGE_DROP + STAGGER_SPAN)
    expect(six.duration()).toBeCloseTo(PAGE_DROP + STAGGER_SPAN)
  })

  test('drops every item the same distance, the one the topmost item needs', () => {
    const { el, drops } = payout({ drops: 3 })
    drops.forEach((drop, index) => (drop.dataset.top = String(index * 50)))

    payoutCashOut(el, { reach: stepped }).progress(1)

    const ys = drops.map((drop) => gsap.getProperty(drop, 'y'))
    expect(new Set(ys).size).toBe(1)
    expect(ys[0]).toBeGreaterThan(DOWN)
  })

  test('starts the bottom item first', () => {
    const { el, drops } = payout({ drops: 3 })

    payoutCashOut(el, { reach }).progress(0.2)

    expect(gsap.getProperty(drops[2], 'y')).toBeGreaterThan(gsap.getProperty(drops[0], 'y'))
  })

  test('lets the drops fall past the scroll box', () => {
    const { el } = payout()
    const box = marked(el, 'data-payout-unclip', 1)[0]
    box.style.overflow = 'auto'

    payoutCashOut(el, { reach }).progress(1)

    expect(box.style.overflow).toBe('visible')
  })

  test('ticks once per item as each one starts to fall', () => {
    const { el } = payout({ drops: 4 })
    let ticks = 0

    const fall = payoutCashOut(el, { reach, tick: () => (ticks += 1) })

    fall.seek(0.01, false)
    expect(ticks).toBe(1)
    fall.seek(STAGGER_SPAN + 0.01, false)
    expect(ticks).toBe(4)
  })

  test('ticks once under reduced motion', () => {
    const { el } = payout({ drops: 4 })
    let ticks = 0

    payoutCashOut(el, { instant: true, reach, tick: () => (ticks += 1) }).progress(1, false)

    expect(ticks).toBe(1)
  })

  test('plays instantly under reduced motion', () => {
    const { el } = payout({ drops: 3 })

    expect(payoutCashOut(el, { instant: true, reach }).duration()).toBe(0)
  })

  test('plays nothing for an empty payout', () => {
    const { el } = payout({ drops: 0, fades: 0 })

    expect(payoutCashOut(el, { reach }).duration()).toBe(0)
  })

  test('holds the path arrival until the whole fall lands', () => {
    expect(CASH_OUT_DURATION).toBeCloseTo(PAGE_DROP + STAGGER_SPAN)
  })
})

describe('cashAward', () => {
  function card() {
    const el = document.createElement('div')
    document.body.append(el)

    return el
  }

  test('drops the card off stage over 0.2s with no opacity fade', () => {
    const el = card()

    const drop = cashAward(0, 2, STACK)(el)

    expect(drop.vars.y).toBe(2 * 30 + 400 + 40)
    expect(drop.duration()).toBe(CASH_DROP)
    expect(drop.vars).not.toHaveProperty('opacity')
  })

  test('each card starts at its current depth times 0.02s', () => {
    const first = cashAward(0, 2, STACK)(card())
    const last = cashAward(2, 0, STACK)(card())

    expect(first.delay()).toBeCloseTo(0.04)
    expect(last.delay()).toBe(0)
  })

  test('the stagger follows the depth argument, not the dom index', () => {
    expect(cashAward(0, 0, STACK)(card()).delay()).toBe(0)
  })

  test('the drop distance still follows the resting depth of the dom index', () => {
    expect(cashAward(0, 0, STACK)(card()).vars.y).toBe(2 * 30 + 400 + 40)
  })
})
