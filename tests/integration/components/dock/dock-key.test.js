import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { createTestingPinia } from '@pinia/testing'
import { useOverlayStore } from '@/overlay/stack'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

vi.mock('@/utils/animations/overlay', () => ({
  playEnter: vi.fn(() => ({ done: Promise.resolve() })),
  playLeave: vi.fn(() => ({ done: Promise.resolve() }))
}))

vi.mock('@/utils/animations/popover', () => ({
  popoverFade: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopIn: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopOut: vi.fn(() => ({ done: Promise.resolve() }))
}))

import DockKey from '@/components/dock/dock-key.vue'

const { t } = createI18n({ locale: 'en-us', legacy: false, messages }).global

let wrapper
let consoleError

function mountKey(dock_slot, props = {}) {
  wrapper = mount(DockKey, {
    props: { dock_slot, ...props },
    global: { plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })] },
    attachTo: document.body
  })
  return wrapper
}

const keySlot = (key, main = false) => ({ kind: 'key', key, main })
const button = () => wrapper.get('[data-testid="dock-key"]')

beforeEach(() => {
  mountOverlayLayers()
})

afterEach(() => {
  removeOverlayLayers()
  consoleError?.mockRestore()
  consoleError = undefined
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

describe('DockKey — key slot', () => {
  test('calls onPress with no arguments', async () => {
    const onPress = vi.fn()
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress }))

    await button().trigger('click')

    expect(onPress).toHaveBeenCalledExactlyOnceWith()
  })

  test('does not call onPress while disabled', async () => {
    const onPress = vi.fn()
    mountKey(keySlot({ icon: 'plus', label: 'Add', disabled: true, onPress }))

    await button().trigger('click')

    expect(onPress).not.toHaveBeenCalled()
  })

  test('labels the button with its label', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }))

    expect(button().attributes('aria-label')).toBe('Add')
  })

  test('prefers aria_label over label for the accessible name', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', aria_label: 'Add a card', onPress: vi.fn() }))

    expect(button().attributes('aria-label')).toBe('Add a card')
  })

  test('a non-main key is icon-only, with no inline label', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }))

    expect(wrapper.find('[data-testid="ui-kit-button__label"]').exists()).toBe(false)
  })

  test('a main key shows its label inline', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }, true))

    expect(wrapper.get('[data-testid="ui-kit-button__label"]').text()).toContain('Add')
  })

  test('a palette sets data-palette and drops the neutral look', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', palette: 'danger', onPress: vi.fn() }))

    expect(button().attributes('data-palette')).toBe('danger')
    expect(button().classes()).not.toContain('ui-kit-btn--neutral')
  })

  test('without a palette the key is neutral and carries no data-palette', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }))

    expect(button().attributes('data-palette')).toBeUndefined()
    expect(button().classes()).toContain('ui-kit-btn--neutral')
  })

  test('renders a badge inside a main key, including a zero count', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 0, onPress: vi.fn() }, true))

    expect(wrapper.get('[data-testid="ui-kit-button__badge"]').text()).toBe('0')
  })

  test('renders a badge on a non-main icon-only key', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 4, onPress: vi.fn() }))

    expect(wrapper.find('[data-testid="ui-kit-button__label"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="ui-kit-button__badge"]').text()).toBe('4')
  })

  test('renders no badge when none is given', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }, true))

    expect(wrapper.find('[data-testid="ui-kit-button__badge"]').exists()).toBe(false)
  })

  test('vertical stacks a main key', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }, true), { vertical: true })

    expect(button().classes()).toContain('ui-kit-btn--vertical')
  })

  test('vertical leaves a non-main key unstacked', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }), { vertical: true })

    expect(button().classes()).not.toContain('ui-kit-btn--vertical')
  })

  test('a main key is not stacked unless vertical', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }, true))

    expect(button().classes()).not.toContain('ui-kit-btn--vertical')
  })

  test('a popover key renders and ignores a press without throwing', async () => {
    consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    mountKey(keySlot({ icon: 'plus', label: 'Open', popover: 'something' }))

    await button().trigger('click')

    expect(useOverlayStore().layers).toHaveLength(0)
    expect(consoleError).not.toHaveBeenCalled()
  })
})

describe('DockKey — TaroPhone slot', () => {
  test('is named TaroPhone', () => {
    mountKey({ kind: 'taro-phone' })

    expect(button().attributes('aria-label')).toBe(t('phone.launcher.title'))
  })

  test('is a non-main icon-only key', () => {
    mountKey({ kind: 'taro-phone' })

    expect(wrapper.find('[data-testid="ui-kit-button__label"]').exists()).toBe(false)
  })
})

describe('DockKey — More slot', () => {
  const items = (onPick) => [
    { icon: 'plus', label: 'First', onPick },
    { icon: 'minus', label: 'Second', onPick: vi.fn() },
    { icon: 'minus', label: 'Popover', popover: 'x' }
  ]

  const trigger = () => wrapper.get('[data-testid="dropdown-button__button"]')
  const options = () =>
    new DOMWrapper(document.body).findAll('[data-testid="dropdown-button__option"]')

  test('names the trigger More', () => {
    mountKey({ kind: 'more', items: items(vi.fn()) })

    expect(trigger().attributes('aria-label')).toBe(t('dock.more-key.label'))
  })

  test('opening lists one option per item, in order', async () => {
    mountKey({ kind: 'more', items: items(vi.fn()) })

    await trigger().trigger('click')

    await flushPromises()

    expect(options().map((option) => option.text())).toEqual(['First', 'Second', 'Popover'])
  })

  test('picking an item calls its onPick with no arguments', async () => {
    const onPick = vi.fn()
    mountKey({ kind: 'more', items: items(onPick) })
    await trigger().trigger('click')
    await flushPromises()

    await options()[0].trigger('click')

    expect(onPick).toHaveBeenCalledExactlyOnceWith()
  })

  test('picking a different item calls only that item', async () => {
    const onPick = vi.fn()
    const slot_items = items(onPick)
    mountKey({ kind: 'more', items: slot_items })
    await trigger().trigger('click')
    await flushPromises()

    await options()[1].trigger('click')

    expect(slot_items[1].onPick).toHaveBeenCalledOnce()
    expect(onPick).not.toHaveBeenCalled()
  })

  test('picking a popover item calls nothing', async () => {
    const onPick = vi.fn()
    mountKey({ kind: 'more', items: items(onPick) })
    await trigger().trigger('click')
    await flushPromises()

    await options()[2].trigger('click')

    expect(onPick).not.toHaveBeenCalled()
  })

  test('a disabled item cannot be picked', async () => {
    const onPick = vi.fn()
    mountKey({ kind: 'more', items: [{ icon: 'plus', label: 'Off', disabled: true, onPick }] })
    await trigger().trigger('click')
    await flushPromises()

    await options()[0].trigger('click')

    expect(onPick).not.toHaveBeenCalled()
  })
})
