import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { mountInHost } from '@tests/helpers/mount-in-host'
import { testidEl } from '@tests/helpers/testid-el'
import TaroPhoneSm from '@/components/taro-phone/taro-phone-sm.vue'

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

const { emitHoverSfx } = await import('@/sfx/bus')
const { vSfx } = await import('@/sfx/directive')

function makeWrapper() {
  return mount(TaroPhoneSm, {
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
      directives: { sfx: {} }
    }
  })
}

describe('TaroPhoneSm — chip', () => {
  test('is the root element, so a parent can anchor to it', () => {
    const wrapper = makeWrapper()
    expect(wrapper.element.dataset.testid).toBe('phone')
  })
})

describe('TaroPhoneSm — station', () => {
  test('stamps the constant data-station="window"', () => {
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-testid="phone"]').attributes('data-station')).toBe('window')
  })
})

describe('TaroPhoneSm — hover rotation', () => {
  test('hover:rotate-2 rides the resting rotate-6, straightening rather than tilting further', () => {
    const wrapper = makeWrapper()
    const classes = wrapper.find('[data-testid="phone"]').classes()
    expect(classes).toContain('rotate-6')
    expect(classes).toContain('hover:rotate-2')
  })

  test('the hover rotation change carries no colour or background class change', () => {
    const wrapper = makeWrapper()
    const classes = wrapper.find('[data-testid="phone"]').classes()
    expect(classes).toContain('bg-surface')
    expect(classes.some((c) => /^hover:(bg|text|outline|border)-/.test(c))).toBe(false)
  })
})

describe('TaroPhoneSm — scale', () => {
  let mounted = []

  afterEach(() => {
    mounted.forEach(({ wrapper, host }) => {
      wrapper.unmount()
      host.remove()
    })
    mounted = []
  })

  function hostOptions(host_style = '') {
    const plugins = [createTestingPinia({ createSpy: vi.fn, stubActions: false })]

    return { host_style, global: { plugins, directives: { sfx: {} } } }
  }

  function track(result) {
    mounted.push(result)

    return result
  }

  test('rests at 0.75 when the caller sets no scale', () => {
    const { wrapper } = track(mountInHost(TaroPhoneSm, hostOptions()))

    expect(getComputedStyle(testidEl(wrapper, 'phone').element).scale).toBe('0.75')
  })

  test('rests at the scale the caller sets through --phone-sm-scale', () => {
    const { wrapper } = track(mountInHost(TaroPhoneSm, hostOptions('--phone-sm-scale: 0.6')))

    expect(getComputedStyle(testidEl(wrapper, 'phone').element).scale).toBe('0.6')
  })

  test('hover straightens to rotate 2deg and grows the resting scale by 8%', async () => {
    const { wrapper } = track(mountInHost(TaroPhoneSm, hostOptions('--phone-sm-scale: 0.5')))
    const phone = testidEl(wrapper, 'phone').element

    expect(getComputedStyle(phone).rotate).toBe('6deg')

    await userEvent.hover(phone)

    await expect.poll(() => getComputedStyle(phone).rotate).toBe('2deg')
    await expect.poll(() => Number(getComputedStyle(phone).scale)).toBeCloseTo(0.54, 5)

    await userEvent.unhover(phone)
    await expect.poll(() => getComputedStyle(phone).rotate).toBe('6deg')
  })

  test('places itself nowhere — it is not absolutely positioned', () => {
    const { wrapper } = track(mountInHost(TaroPhoneSm, hostOptions()))

    expect(getComputedStyle(testidEl(wrapper, 'phone').element).position).toBe('static')
  })
})

describe('TaroPhoneSm — transform transition duration', () => {
  test('carries duration-150 on the transform transition', () => {
    const wrapper = makeWrapper()
    const classes = wrapper.find('[data-testid="phone"]').classes()
    expect(classes).toContain('transition-transform')
    expect(classes).toContain('duration-150')
  })

  test('carries no duration other than the shortened one', () => {
    const wrapper = makeWrapper()
    const classes = wrapper.find('[data-testid="phone"]').classes()
    // Not an enumerated blocklist: any duration class that isn't duration-150 fails,
    // so reverting to the superseded duration-200 — or drifting to any other value — trips this.
    expect(classes.filter((c) => c.startsWith('duration-'))).toEqual(['duration-150'])
  })
})

describe('TaroPhoneSm — hover transforms stay gated behind hover:', () => {
  test('no unconditional transform class applies the hover rotation or scale values outside hover:', () => {
    const wrapper = makeWrapper()
    const classes = wrapper.find('[data-testid="phone"]').classes()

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
    return mount(TaroPhoneSm, {
      global: {
        plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })],
        directives: { sfx: vSfx }
      }
    })
  }

  test('a mouse pointerenter plays the hover sfx', () => {
    vi.clearAllMocks()
    const wrapper = mountWithRealDirective()

    wrapper
      .find('[data-testid="phone"]')
      .element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))

    expect(emitHoverSfx).toHaveBeenCalledWith('ui.hover')
  })

  test('a touch pointerenter plays no hover sfx', () => {
    vi.clearAllMocks()
    const wrapper = mountWithRealDirective()

    wrapper
      .find('[data-testid="phone"]')
      .element.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }))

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
    mount(TaroPhoneSm, {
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
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-testid="phone__screen"]').classes()).toContain('bg-ink-muted')
    expect(wrapper.find('[data-testid="phone__screen"]').classes()).not.toContain('bg-well')
  })

  test('the home-button outline uses the ink-muted role, not well', () => {
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-testid="phone__home-button"]').classes()).toContain(
      'outline-ink-muted'
    )
    expect(wrapper.find('[data-testid="phone__home-button"]').classes()).not.toContain(
      'outline-well'
    )
  })

  test('the chip body stays on the surface role', () => {
    const wrapper = makeWrapper()
    expect(wrapper.find('[data-testid="phone"]').classes()).toContain('bg-surface')
  })

  test('carries no dark: variant override anywhere in the markup', () => {
    const wrapper = makeWrapper()
    expect(wrapper.html()).not.toMatch(/\bdark:/)
  })
})
