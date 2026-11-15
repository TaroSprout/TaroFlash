import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { nextTick } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { setChromeCovered } from '../../../helpers/chrome-cover-mock'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

vi.mock('@/composables/ui/safe-area', async () => {
  const m = await import('../../../helpers/chrome-cover-mock')
  return m.chromeCoverMockModule
})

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

import BottomDock from '@/components/dock/bottom-dock.vue'

const { t } = createI18n({ locale: 'en-us', legacy: false, messages }).global

let wrapper

const key = (label, main = false) => ({
  kind: 'key',
  key: { icon: 'plus', label, onPress: () => {} },
  main
})

function mountDock(dock_slots) {
  wrapper = mount(BottomDock, {
    props: { dock_slots },
    global: { plugins: [createTestingPinia({ createSpy: vi.fn })] },
    attachTo: document.body
  })

  return wrapper
}

function rowOrder() {
  return wrapper.findAll('[data-testid="bottom-dock__slot"]').map((cell) => {
    if (cell.find('[data-testid="dock-key__more"]').exists()) return 'more'

    return cell.get('[data-testid="dock-key"]').attributes('aria-label')
  })
}

beforeEach(() => {
  mountOverlayLayers()
})

afterEach(() => {
  removeOverlayLayers()
  wrapper?.unmount()
  wrapper = undefined
  setChromeCovered(false)
  document.body.innerHTML = ''
})

describe('BottomDock — row order', () => {
  test('puts the main key in the middle of an even number of other keys', () => {
    mountDock([key('a'), key('b'), key('main', true), key('c'), key('d')])

    expect(rowOrder()).toEqual(['a', 'b', 'main', 'c', 'd'])
  })

  test('puts the main key after the larger half when the others are odd', () => {
    mountDock([key('a'), key('b'), key('c'), key('main', true)])

    expect(rowOrder()).toEqual(['a', 'b', 'main', 'c'])
  })

  test('moves a main key declared first into the middle', () => {
    mountDock([key('main', true), key('a'), key('b')])

    expect(rowOrder()).toEqual(['a', 'main', 'b'])
  })

  test('keeps a lone main key', () => {
    mountDock([key('main', true)])

    expect(rowOrder()).toEqual(['main'])
  })

  test('keeps declaration order among keys when none is main', () => {
    mountDock([key('a'), key('b'), key('c')])

    expect(rowOrder()).toEqual(['a', 'b', 'c'])
  })

  test('places TaroPhone and More like any other non-main slot', () => {
    mountDock([
      { kind: 'taro-phone' },
      key('main', true),
      { kind: 'more', items: [{ icon: 'plus', label: 'x', onPick: () => {} }] }
    ])

    expect(rowOrder()).toEqual([t('phone.launcher.title'), 'main', 'more'])
  })

  test('renders one cell per slot', () => {
    mountDock([key('a'), key('b'), key('c')])

    expect(wrapper.findAll('[data-testid="bottom-dock__slot"]')).toHaveLength(3)
  })

  test('renders no cells for an empty list', () => {
    mountDock([])

    expect(wrapper.findAll('[data-testid="bottom-dock__slot"]')).toHaveLength(0)
  })

  test('shows the label only on the main key', () => {
    mountDock([key('a'), key('main', true)])

    expect(wrapper.findAll('[data-testid="ui-kit-button__label"]')).toHaveLength(1)
  })
})

describe('BottomDock — Safari bar', () => {
  test('is not marked covered when browser chrome leaves the bottom strip clear', () => {
    setChromeCovered(false)
    mountDock([key('a')])

    expect(wrapper.get('[data-testid="bottom-dock"]').attributes('data-covered')).toBe('false')
  })

  test('is marked covered when browser chrome already sits over the bottom strip', () => {
    setChromeCovered(true)
    mountDock([key('a')])

    expect(wrapper.get('[data-testid="bottom-dock"]').attributes('data-covered')).toBe('true')
  })

  test('follows the cover state as it changes', async () => {
    mountDock([key('a')])

    setChromeCovered(true)
    await nextTick()

    expect(wrapper.get('[data-testid="bottom-dock"]').attributes('data-covered')).toBe('true')
  })

  test('pins to the bottom edge', () => {
    mountDock([key('a')])

    const style = getComputedStyle(wrapper.get('[data-testid="bottom-dock"]').element)

    expect(style.position).toBe('fixed')
    expect(style.bottom).toBe('0px')
  })
})
