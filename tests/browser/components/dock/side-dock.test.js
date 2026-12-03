import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { h, nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { createTestingPinia } from '@pinia/testing'
import { page } from 'vite-plus/test/browser/context'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { keySlot } from '@tests/helpers/dock-slots'
import { SideDock } from '@tests/support/components/dock/side-dock/side-dock'

const { answer } = vi.hoisted(() => ({ answer: { value: { layout_mode: 'side-dock' } } }))
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer })
}))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/platform/media-query', () => ({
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

const { t } = createI18n({ locale: 'en-us', legacy: false, messages }).global

let wrapper

function mountDock(props = {}, slots = {}) {
  wrapper = SideDock.mount({
    props: { back_key: false, top: [], foot: [], phone: false, ...props },
    slots,
    global: { plugins: [createTestingPinia({ createSpy: vi.fn })] },
    attachTo: document.body
  })

  return wrapper
}

const labelsIn = (group) => group.keys.map((key) => key.button.attributes('aria-label'))

beforeEach(() => {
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

describe('SideDock — phone', () => {
  const phoneSlot = { phone: '<span data-testid="phone-slot-content" />' }

  test('renders the phone slot content when phone is on', () => {
    mountDock({ phone: true }, phoneSlot)

    expect(wrapper.phone_slot_content.exists()).toBe(true)
  })

  test('renders no phone holder when phone is off', () => {
    mountDock({ phone: false }, phoneSlot)

    expect(wrapper.phone.exists()).toBe(false)
    expect(wrapper.slot_content.exists()).toBe(false)
  })

  test('sits above the top pill as the topmost item of the rail', () => {
    mountDock({ phone: true, back_key: true }, phoneSlot)

    const phone = wrapper.phone.element.getBoundingClientRect()
    const pill = wrapper.top_pill.element.getBoundingClientRect()

    expect(phone.bottom).toBeLessThanOrEqual(pill.top)
  })
})

describe('SideDock — groups', () => {
  test('shows no back key when back_key is false', () => {
    mountDock({ top: [keySlot('a')] })

    expect(wrapper.back_key.exists()).toBe(false)
  })

  test('puts the back key first in the top group, ahead of the top keys', () => {
    mountDock({ back_key: true, top: [keySlot('a'), keySlot('b')] })

    const top = wrapper.top
    const children = Array.from(top.element.children).map((child) =>
      child.getAttribute('data-testid')
    )

    expect(children).toEqual(['side-dock__back-key', 'side-dock__slot', 'side-dock__slot'])
  })

  test('renders the back key as a solid key that is neutral and icon-only', () => {
    mountDock({ back_key: true })

    const back = wrapper.back_key_button.root

    expect(back.classes()).toContain('ui-kit-btn--neutral')
    expect(back.classes()).toContain('ui-kit-btn--icon-only')
  })

  test('keeps top and foot keys in their own groups in order', () => {
    mountDock({ top: [keySlot('a'), keySlot('b')], foot: [keySlot('c')] })

    expect(labelsIn(wrapper.top_group)).toEqual(['a', 'b'])
    expect(labelsIn(wrapper.foot_group)).toEqual(['c'])
  })

  test('renders TaroPhone and More slots in the foot group', () => {
    mountDock({
      foot: [{ kind: 'taro-phone' }, { kind: 'more', items: [] }]
    })

    expect(labelsIn(wrapper.foot_group)).toEqual([t('phone.launcher.title')])
    expect(wrapper.foot_group.more.exists()).toBe(true)
  })

  test('puts the top group above the foot group', () => {
    const frame = document.createElement('div')
    frame.style.cssText =
      'position:relative;height:600px;width:300px;--dock-box-top:0px;--dock-box-bottom:0px;--dock-box-end:0px;--dock-lane-width:100px;--dock-axis:50px'
    document.body.appendChild(frame)
    mountDock({ top: [keySlot('a')], foot: [keySlot('b')] })
    frame.appendChild(wrapper.root.element)

    const top = wrapper.top.element.getBoundingClientRect()
    const foot = wrapper.foot.element.getBoundingClientRect()

    expect(top.bottom).toBeLessThanOrEqual(foot.top)
  })
})

describe('SideDock — leaving width', () => {
  function mountInFrame() {
    const frame = document.createElement('div')
    frame.style.cssText =
      'position:relative;height:600px;width:300px;--dock-box-top:0px;--dock-box-bottom:0px;--dock-box-end:0px;--dock-lane-width:100px;--dock-prev-lane-width:60px;--dock-axis:50px'
    document.body.appendChild(frame)
    mountDock({ top: [keySlot('a')] })
    frame.appendChild(wrapper.root.element)
  }

  test('takes the current lane width by default', () => {
    mountInFrame()

    expect(getComputedStyle(wrapper.root.element).width).toBe('100px')
  })

  test('takes the previous lane width while marked as data-dock-box previous', async () => {
    mountInFrame()

    wrapper.root.element.setAttribute('data-dock-box', 'previous')
    await nextTick()

    expect(getComputedStyle(wrapper.root.element).width).toBe('60px')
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

    expect(wrapper.keys[0].button.classes()).toContain('ui-kit-btn--vertical')
    expect(getComputedStyle(wrapper.keys[0].face.content.element).flexDirection).toBe('column')
    expect(wrapper.keys[0].face.badge.text()).toBe('3')
  })
})

describe('SideDock — key identity', () => {
  const slotNodes = (group) => group.slots.map((slot) => slot.element)

  test('reordering the top keys moves their elements rather than recreating them', async () => {
    const a = keySlot('a')
    const b = keySlot('b')
    mountDock({ top: [a, b] })
    const [node_a, node_b] = slotNodes(wrapper.top_group)

    await wrapper.setProps({ top: [b, a] })

    const [first, second] = slotNodes(wrapper.top_group)

    expect(first).toBe(node_b)
    expect(second).toBe(node_a)
  })

  test('reordering the foot keys moves their elements rather than recreating them', async () => {
    const a = keySlot('a')
    const b = keySlot('b')
    mountDock({ foot: [a, b] })
    const [node_a, node_b] = slotNodes(wrapper.foot_group)

    await wrapper.setProps({ foot: [b, a] })

    const [first, second] = slotNodes(wrapper.foot_group)

    expect(first).toBe(node_b)
    expect(second).toBe(node_a)
  })

  test('a key with a stable id keeps its element when its label and icon change', async () => {
    const before = {
      kind: 'key',
      key: { id: 'select-all', icon: 'plus', label: 'Select all', onPress: () => {} }
    }
    const after = {
      kind: 'key',
      key: { id: 'select-all', icon: 'minus', label: 'Deselect all', onPress: () => {} }
    }
    mountDock({ top: [before] })
    const [node] = slotNodes(wrapper.top_group)

    await wrapper.setProps({ top: [after] })

    const nodes = slotNodes(wrapper.top_group)
    expect(nodes).toHaveLength(1)
    expect(nodes[0]).toBe(node)
  })

  test('a key without an id is recreated when its label changes', async () => {
    mountDock({ top: [keySlot('a')] })
    const [node] = slotNodes(wrapper.top_group)

    await wrapper.setProps({ top: [keySlot('b')] })

    expect(slotNodes(wrapper.top_group)[0]).not.toBe(node)
  })

  test('two identical keys in one group both render, each with its own element', () => {
    mountDock({ top: [keySlot('a'), keySlot('a')] })

    const nodes = slotNodes(wrapper.top_group)

    expect(nodes).toHaveLength(2)
    expect(nodes[0]).not.toBe(nodes[1])
  })

  test('a duplicated key keeps the element of its first occurrence when a third is added', async () => {
    const dup = keySlot('a')
    mountDock({ top: [dup, dup] })
    const [first, second] = slotNodes(wrapper.top_group)

    await wrapper.setProps({ top: [dup, dup, keySlot('b')] })

    const nodes = slotNodes(wrapper.top_group)
    expect(nodes).toHaveLength(3)
    expect(nodes[0]).toBe(first)
    expect(nodes[1]).toBe(second)
  })
})

describe('SideDock — placement', () => {
  const FRAME_VARS =
    '--dock-box-top:20px;--dock-box-bottom:30px;--dock-box-end:12px;--dock-lane-width:80px;--dock-axis:40px;--dock-move:0.3s;--frame-gutter:0px'

  function mountInFrame() {
    const frame = document.createElement('div')
    frame.style.cssText = `position:relative;height:400px;width:300px;${FRAME_VARS}`
    document.body.appendChild(frame)
    mountDock()
    frame.appendChild(wrapper.root.element)

    return frame
  }

  test('is absolutely positioned between the frame box top and bottom', () => {
    mountInFrame()

    const style = getComputedStyle(wrapper.root.element)

    expect(style.position).toBe('absolute')
    expect(style.top).toBe('20px')
    expect(style.bottom).toBe('30px')
  })

  test('sits at the frame box end with the lane width', () => {
    mountInFrame()

    const style = getComputedStyle(wrapper.root.element)

    expect(style.right).toBe('12px')
    expect(style.width).toBe('80px')
  })

  test('adds the frame gutter to the frame box end', () => {
    const frame = mountInFrame()
    frame.style.setProperty('--frame-gutter', '24px')

    expect(getComputedStyle(wrapper.root.element).right).toBe('36px')
  })

  test('moves with the frame move time', () => {
    mountInFrame()

    expect(getComputedStyle(wrapper.root.element).transitionDuration).toBe('0.3s')
  })

  test('puts the rail on the dock axis', () => {
    mountInFrame()

    expect(getComputedStyle(wrapper.rail.element).left).toBe('40px')
  })

  test('starts the top pill 12px below the top of the rail', () => {
    mountInFrame()

    expect(getComputedStyle(wrapper.rail.element).paddingTop).toBe('12px')
  })

  test.each([
    ['app', '12px', 0.7],
    ['os', '0px', 0.62]
  ])('the %s lane sets a %s rail top padding and a %s phone scale', (lane, padding, scale) => {
    const frame = mountInFrame()
    frame.classList.add('layout-frame')
    frame.dataset.dockLane = lane

    expect(getComputedStyle(wrapper.rail.element).paddingTop).toBe(padding)
    expect(
      getComputedStyle(wrapper.root.element).getPropertyValue('--side-dock-phone-scale').trim()
    ).toBe(String(scale))
  })
})

describe('SideDock — foot padding while leaving', () => {
  function mountWithSafeBottoms() {
    const frame = document.createElement('div')
    frame.style.cssText =
      'position:relative;height:400px;width:300px;--dock-safe-bottom:7px;--dock-prev-safe-bottom:31px'
    document.body.appendChild(frame)
    mountDock({ foot: [keySlot('a')] })
    frame.appendChild(wrapper.root.element)
  }

  test('pads the rail foot with the current safe bottom while unpinned', () => {
    mountWithSafeBottoms()

    expect(getComputedStyle(wrapper.rail.element).paddingBottom).toBe('31px')
  })

  test('pads the rail foot with the previous safe bottom while marked as data-dock-box previous', async () => {
    mountWithSafeBottoms()
    wrapper.root.element.setAttribute('data-dock-box', 'previous')
    await nextTick()

    expect(getComputedStyle(wrapper.rail.element).paddingBottom).toBe('55px')
  })
})
