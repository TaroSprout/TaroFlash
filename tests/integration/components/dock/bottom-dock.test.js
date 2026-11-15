import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { nextTick } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { keySlot } from '@tests/helpers/dock-slots'
import { computedStyleOf } from '@tests/helpers/computed-style'
import { testidNodes } from '@tests/helpers/testid-el'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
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

import BottomDock from '@/components/dock/bottom-dock.vue'

const { t } = createI18n({ locale: 'en-us', legacy: false, messages }).global

let wrapper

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
  document.body.innerHTML = ''
})

describe('BottomDock — row order', () => {
  test('keeps declaration order, leaving a main key where it was declared', () => {
    mountDock([keySlot('main', true), keySlot('a'), keySlot('b')])

    expect(rowOrder()).toEqual(['main', 'a', 'b'])
  })

  test('keeps a lone main key', () => {
    mountDock([keySlot('main', true)])

    expect(rowOrder()).toEqual(['main'])
  })

  test('keeps declaration order among keys when none is main', () => {
    mountDock([keySlot('a'), keySlot('b'), keySlot('c')])

    expect(rowOrder()).toEqual(['a', 'b', 'c'])
  })

  test('places TaroPhone and More like any other non-main slot', () => {
    mountDock([
      { kind: 'taro-phone' },
      keySlot('main', true),
      { kind: 'more', items: [{ icon: 'plus', label: 'x', onPick: () => {} }] }
    ])

    expect(rowOrder()).toEqual([t('phone.launcher.title'), 'main', 'more'])
  })

  test('renders one cell per slot', () => {
    mountDock([keySlot('a'), keySlot('b'), keySlot('c')])

    expect(wrapper.findAll('[data-testid="bottom-dock__slot"]')).toHaveLength(3)
  })

  test('renders no cells for an empty list', () => {
    mountDock([])

    expect(wrapper.findAll('[data-testid="bottom-dock__slot"]')).toHaveLength(0)
  })

  test('shows the label only on the main key', () => {
    mountDock([keySlot('a'), keySlot('main', true)])

    expect(wrapper.findAll('[data-testid="ui-kit-button__label"]')).toHaveLength(1)
  })
})

describe('BottomDock — main key width', () => {
  test('the main key cell grows to fill the row while the others hug their content', () => {
    mountDock([keySlot('a'), keySlot('main', true)])

    const [other, main] = wrapper
      .findAll('[data-testid="bottom-dock__slot"]')
      .map((cell) => getComputedStyle(cell.element).flexGrow)

    expect(other).toBe('0')
    expect(main).toBe('1')
  })
})

describe('BottomDock — placement', () => {
  const FRAME_VARS =
    '--dock-box-bottom:10px;--dock-box-start:0px;--dock-box-end:0px;--dock-prev-box-bottom:90px;--dock-prev-box-start:0px;--dock-prev-box-end:0px;--bottom-dock-height:60px;--bottom-dock-prev-height:75px'

  function mountInFrame() {
    const frame = document.createElement('div')
    frame.style.cssText = `position:relative;height:400px;width:300px;${FRAME_VARS}`
    document.body.appendChild(frame)
    mountDock([keySlot('a')])
    frame.appendChild(wrapper.element)
  }

  test('is absolutely positioned and sits at the frame box bottom', () => {
    mountInFrame()

    const style = computedStyleOf(wrapper, 'bottom-dock')

    expect(style.position).toBe('absolute')
    expect(style.bottom).toBe('10px')
  })

  test('keeps the bottom dock edge as a margin under the row', () => {
    mountInFrame()
    wrapper.element.parentElement.style.setProperty('--bottom-dock-edge', '4px')

    expect(computedStyleOf(wrapper, 'bottom-dock').marginBottom).toBe('4px')
  })

  test('reads the previous box while marked as data-dock-box previous', async () => {
    mountInFrame()

    wrapper.get('[data-testid="bottom-dock"]').element.setAttribute('data-dock-box', 'previous')
    await nextTick()

    expect(computedStyleOf(wrapper, 'bottom-dock').bottom).toBe('90px')
  })

  test('keeps the current dock height until it is marked as data-dock-box previous', () => {
    mountInFrame()

    expect(computedStyleOf(wrapper, 'bottom-dock').height).toBe('60px')
  })

  test('takes the previous dock height while marked as data-dock-box previous', async () => {
    mountInFrame()

    wrapper.get('[data-testid="bottom-dock"]').element.setAttribute('data-dock-box', 'previous')
    await nextTick()

    expect(computedStyleOf(wrapper, 'bottom-dock').height).toBe('75px')
  })
})

describe('BottomDock — key identity', () => {
  const cellNodes = () => testidNodes(wrapper, 'bottom-dock__slot')

  test('reordering keys moves their elements rather than recreating them', async () => {
    const a = keySlot('a')
    const b = keySlot('b')
    mountDock([a, b])
    const [node_a, node_b] = cellNodes()

    await wrapper.setProps({ dock_slots: [b, a] })

    const [first, second] = cellNodes()

    expect(first).toBe(node_b)
    expect(second).toBe(node_a)
  })

  test('a popover key and a press key with the same label are distinct identities', async () => {
    const press = keySlot('same')
    const popover = { kind: 'key', key: { icon: 'plus', label: 'same', popover: 'p' } }
    mountDock([press, popover])
    const [node_press, node_popover] = cellNodes()

    await wrapper.setProps({ dock_slots: [popover, press] })

    const [first, second] = cellNodes()

    expect(first).toBe(node_popover)
    expect(second).toBe(node_press)
  })

  test('two identical keys both render and keep their elements when a third is added', async () => {
    const dup = keySlot('a')
    mountDock([dup, dup])
    const [first, second] = cellNodes()
    expect(first).not.toBe(second)

    await wrapper.setProps({ dock_slots: [dup, dup, keySlot('b')] })

    const nodes = cellNodes()
    expect(nodes).toHaveLength(3)
    expect(nodes[0]).toBe(first)
    expect(nodes[1]).toBe(second)
  })
})
