import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { createTestingPinia } from '@pinia/testing'
import { attachHost } from '@tests/helpers/mount-in-host'
import { TaroPhoneSm } from '@tests/support/components/taro-phone/taro-phone-sm/taro-phone-sm.js'

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

const { emitHoverSfx } = await import('@/sfx/bus')
const { vSfx } = await import('@/sfx/directive')

function makeWrapper() {
  return TaroPhoneSm.mount({
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
      directives: { sfx: {} }
    }
  })
}

describe('TaroPhoneSm — chip', () => {
  test('is the root element, so a parent can anchor to it', () => {
    const phone = makeWrapper()
    expect(phone.wrapper.element.dataset.testid).toBe('phone')
  })
})

describe('TaroPhoneSm — station', () => {
  test('stamps the constant data-station="window"', () => {
    const phone = makeWrapper()
    expect(phone.attr('data-station')).toBe('window')
  })
})

describe('TaroPhoneSm — hover rotation', () => {
  test('hover:rotate-2 rides the resting rotate-6, straightening rather than tilting further', () => {
    const phone = makeWrapper()
    const classes = phone.classes()
    expect(classes).toContain('rotate-6')
    expect(classes).toContain('hover:rotate-2')
  })

  test('the hover rotation change carries no colour or background class change', () => {
    const phone = makeWrapper()
    const classes = phone.classes()
    expect(classes).toContain('bg-surface')
    expect(classes.some((c) => /^hover:(bg|text|outline|border)-/.test(c))).toBe(false)
  })
})

describe('TaroPhoneSm — scale', () => {
  let mounted = []

  afterEach(() => {
    mounted.forEach(({ phone, host }) => {
      phone.unmount()
      host.remove()
    })
    mounted = []
  })

  function mountInHost(host_style = '') {
    const plugins = [createTestingPinia({ createSpy: vi.fn, stubActions: false })]
    const host = attachHost({ host_style })
    const phone = TaroPhoneSm.mount({
      attachTo: host,
      global: { plugins, directives: { sfx: {} } }
    })
    mounted.push({ phone, host })

    return phone
  }

  test('rests at 0.75 when the caller sets no scale', () => {
    const phone = mountInHost()

    expect(getComputedStyle(phone.root.element).scale).toBe('0.75')
  })

  test('rests at the scale the caller sets through --phone-sm-scale', () => {
    const phone = mountInHost('--phone-sm-scale: 0.6')

    expect(getComputedStyle(phone.root.element).scale).toBe('0.6')
  })

  test('hover straightens to rotate 2deg and grows the resting scale by 8%', async () => {
    const phone = mountInHost('--phone-sm-scale: 0.5').root.element

    expect(getComputedStyle(phone).rotate).toBe('6deg')

    await userEvent.hover(phone)

    await expect.poll(() => getComputedStyle(phone).rotate).toBe('2deg')
    await expect.poll(() => Number(getComputedStyle(phone).scale)).toBeCloseTo(0.54, 5)

    await userEvent.unhover(phone)
    await expect.poll(() => getComputedStyle(phone).rotate).toBe('6deg')
  })

  test('places itself nowhere — it is not absolutely positioned', () => {
    const phone = mountInHost()

    expect(getComputedStyle(phone.root.element).position).toBe('static')
  })
})

describe('TaroPhoneSm — transform transition duration', () => {
  test('carries duration-150 on the transform transition', () => {
    const phone = makeWrapper()
    const classes = phone.classes()
    expect(classes).toContain('transition-transform')
    expect(classes).toContain('duration-150')
  })

  test('carries no duration other than the shortened one', () => {
    const phone = makeWrapper()
    const classes = phone.classes()
    // Not an enumerated blocklist: any duration class that isn't duration-150 fails,
    // so reverting to the superseded duration-200 — or drifting to any other value — trips this.
    expect(classes.filter((c) => c.startsWith('duration-'))).toEqual(['duration-150'])
  })
})

describe('TaroPhoneSm — hover transforms stay gated behind hover:', () => {
  test('no unconditional transform class applies the hover rotation or scale values outside hover:', () => {
    const phone = makeWrapper()
    const classes = phone.classes()

    // Every transform class that moves the chip beyond its resting rotate-6/scale-75
    // is hover:-prefixed — Tailwind compiles hover: to @media (hover: hover), which
    // JSDOM/Chromium test mode can't evaluate directly, so this checks the class-level
    // proxy: the motion values only ever appear gated, never bare.
    expect(classes).not.toContain('rotate-2')
    expect(classes).not.toContain('scale-81')
  })
})

describe('TaroPhoneSm — hover sfx pointer gating', () => {
  function mountWithRealDirective() {
    return TaroPhoneSm.mount({
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
        directives: { sfx: vSfx }
      }
    })
  }

  test('a mouse pointerenter plays the hover sfx', () => {
    vi.clearAllMocks()
    const phone = mountWithRealDirective()

    phone.root.element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))

    expect(emitHoverSfx).toHaveBeenCalledWith('ui.hover')
  })

  test('a touch pointerenter plays no hover sfx', () => {
    vi.clearAllMocks()
    const phone = mountWithRealDirective()

    phone.root.element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }))

    expect(emitHoverSfx).not.toHaveBeenCalled()
  })
})

describe('TaroPhoneSm — hover sfx wiring', () => {
  test('v-sfx is bound with hover set to ui.hover', () => {
    let captured
    const captureDirective = {
      mounted: (_el, binding) => (captured = binding.value),
      updated: (_el, binding) => (captured = binding.value)
    }
    TaroPhoneSm.mount({
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
        directives: { sfx: captureDirective }
      }
    })
    expect(captured).toEqual({ hover: 'ui.hover' })
  })
})

describe('TaroPhoneSm — collapsed colour roles', () => {
  test('the collapsed screen uses the ink-muted role, not well', () => {
    const phone = makeWrapper()
    expect(phone.screen.classes()).toContain('bg-ink-muted')
    expect(phone.screen.classes()).not.toContain('bg-well')
  })

  test('the home-button outline uses the ink-muted role, not well', () => {
    const phone = makeWrapper()
    expect(phone.home_button.classes()).toContain('outline-ink-muted')
    expect(phone.home_button.classes()).not.toContain('outline-well')
  })

  test('the chip body stays on the surface role', () => {
    const phone = makeWrapper()
    expect(phone.classes()).toContain('bg-surface')
  })

  test('carries no dark: variant override anywhere in the markup', () => {
    const phone = makeWrapper()
    expect(phone.wrapper.html()).not.toMatch(/\bdark:/)
  })
})
