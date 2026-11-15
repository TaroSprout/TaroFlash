import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { createTestingPinia } from '@pinia/testing'
import { page } from 'vite-plus/test/browser/context'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { CHIP } from '@tests/helpers/status-chip'
import { inlineStyleOf } from '@tests/helpers/inline-style'

const { status_chip, answer } = vi.hoisted(() => {
  const status_chip = { value: null }
  const answer = { value: { layout_mode: 'side-dock' } }
  return { status_chip, answer }
})
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ status_chip, answer })
}))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ go: vi.fn(), push: vi.fn(), options: { history: { state: { back: null } } } })
}))

vi.mock('@/utils/animations/dock-keys', () => ({
  dockKeyFadeIn: (_el, done) => done(),
  dockKeyFadeOut: (_el, done) => done()
}))

vi.mock('@floating-ui/vue', () => ({
  useFloating: vi.fn(() => ({
    placement: { value: 'bottom-start' },
    middlewareData: { value: {} },
    floatingStyles: { value: {} }
  })),
  shift: vi.fn(() => ({})),
  flip: vi.fn(() => ({})),
  autoUpdate: vi.fn(),
  arrow: vi.fn(() => ({})),
  offset: vi.fn(() => ({})),
  hide: vi.fn(() => ({})),
  size: vi.fn(() => ({}))
}))

import SideDock from '@/components/dock/side-dock.vue'

const { t } = createI18n({ locale: 'en-us', legacy: false, messages }).global

let wrapper

const key = (label, main = false) => ({
  kind: 'key',
  key: { icon: 'plus', label, onPress: () => {} },
  main
})

function mountDock(props = {}) {
  wrapper = mount(SideDock, {
    props: { back_key: false, top: [], foot: [], ...props },
    global: { plugins: [createTestingPinia({ createSpy: vi.fn })] },
    attachTo: document.body
  })

  return wrapper
}

const labelsIn = (testid) =>
  wrapper
    .get(`[data-testid="${testid}"]`)
    .findAll('[data-testid="dock-key"]')
    .map((button) => button.attributes('aria-label'))

beforeEach(() => {
  status_chip.value = null
  answer.value = { layout_mode: 'side-dock' }
  mountOverlayLayers()
})

afterEach(async () => {
  removeOverlayLayers()
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
  await page.viewport(414, 896)
})

describe('SideDock — groups', () => {
  test('shows no back key when back_key is false', () => {
    mountDock({ top: [key('a')] })

    expect(wrapper.find('[data-testid="side-dock__back-key"]').exists()).toBe(false)
  })

  test('puts the back key first in the top group, ahead of the top keys', () => {
    mountDock({ back_key: true, top: [key('a'), key('b')] })

    const top = wrapper.get('[data-testid="side-dock__top"]')
    const children = Array.from(top.element.children).map((child) =>
      child.getAttribute('data-testid')
    )

    expect(children).toEqual(['side-dock__back-key', 'side-dock__slot', 'side-dock__slot'])
  })

  test('renders the back key as a solid key that is neutral and icon-only', () => {
    mountDock({ back_key: true })

    const back = wrapper.get('[data-testid="side-dock__back-key"] [data-testid="ui-kit-button"]')

    expect(back.classes()).toContain('ui-kit-btn--neutral')
    expect(back.classes()).toContain('ui-kit-btn--icon-only')
  })

  test('keeps top and foot keys in their own groups in order', () => {
    mountDock({ top: [key('a'), key('b')], foot: [key('c')] })

    expect(labelsIn('side-dock__top')).toEqual(['a', 'b'])
    expect(labelsIn('side-dock__foot')).toEqual(['c'])
  })

  test('renders TaroPhone and More slots in the foot group', () => {
    mountDock({
      foot: [{ kind: 'taro-phone' }, { kind: 'more', items: [] }]
    })

    expect(labelsIn('side-dock__foot')).toEqual([t('phone.launcher.title')])
    expect(
      wrapper.get('[data-testid="side-dock__foot"]').find('[data-testid="dock-key__more"]').exists()
    ).toBe(true)
  })

  test('puts the top group above the foot group', () => {
    mountDock({ top: [key('a')], foot: [key('b')] })

    const top = wrapper.get('[data-testid="side-dock__top"]').element.getBoundingClientRect()
    const foot = wrapper.get('[data-testid="side-dock__foot"]').element.getBoundingClientRect()

    expect(top.bottom).toBeLessThanOrEqual(foot.top)
  })
})

describe('SideDock — main keys', () => {
  test('a key with a badge stacks its icon above the count', () => {
    mountDock({
      top: [
        {
          kind: 'key',
          key: { icon: 'plus', label: 'Add', badge: 3, onPress: () => {} },
          main: false
        }
      ]
    })

    expect(wrapper.get('[data-testid="dock-key"]').classes()).toContain('ui-kit-btn--vertical')
    expect(
      getComputedStyle(wrapper.get('[data-testid="ui-kit-button__content"]').element).flexDirection
    ).toBe('column')
    expect(wrapper.get('[data-testid="ui-kit-button__badge"]').text()).toBe('3')
  })
})

describe('SideDock — status chip', () => {
  const styleOf = (name) => inlineStyleOf(wrapper, '[data-testid="side-dock"]', name)

  test('with no chip it sets only the fallback move time', () => {
    mountDock()

    expect(styleOf('--status-chip-move')).toBe('0.5s')
    expect(styleOf('--status-chip-shift')).toBe('')
    expect(styleOf('--status-chip-top')).toBe('')
    expect(styleOf('--status-chip-bottom')).toBe('')
  })

  test('a chip with a move time uses it for the move', () => {
    status_chip.value = { ...CHIP, duration: 0.25 }
    mountDock()

    expect(styleOf('--status-chip-move')).toBe('0.25s')
  })

  test('a chip without a move time falls back to the default move', () => {
    status_chip.value = { ...CHIP }
    mountDock()

    expect(styleOf('--status-chip-move')).toBe('0.5s')
  })

  test('a chip in the upper half starts the dock below the chip', () => {
    status_chip.value = { ...CHIP }
    mountDock()

    expect(styleOf('--status-chip-shift')).toBe(
      `calc(${CHIP.x + CHIP.width / 2}px - 100vw + env(safe-area-inset-right) / 2)`
    )
    expect(styleOf('--status-chip-top')).toBe(
      `max(0px, ${CHIP.y + CHIP.height}px - var(--header-height))`
    )
    expect(styleOf('--status-chip-bottom')).toBe('')
  })

  test('a chip at the lane foot ends the dock above the chip', () => {
    status_chip.value = { ...CHIP, y: 800 }
    mountDock()

    expect(styleOf('--status-chip-shift')).toBe(
      `calc(${CHIP.x + CHIP.width / 2}px - 100vw + env(safe-area-inset-right) / 2)`
    )
    expect(styleOf('--status-chip-bottom')).toBe('max(0px, 100dvh - 800px)')
    expect(styleOf('--status-chip-top')).toBe('')
  })

  test('a chip exactly at the vertical midpoint counts as upper half', () => {
    status_chip.value = { ...CHIP, y: window.innerHeight / 2 - CHIP.height / 2 }
    mountDock()

    expect(styleOf('--status-chip-top')).not.toBe('')
    expect(styleOf('--status-chip-bottom')).toBe('')
  })
})
