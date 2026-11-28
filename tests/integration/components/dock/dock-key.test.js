import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { createTestingPinia } from '@pinia/testing'
import { effectScope, shallowRef } from 'vue'
import { useOverlayStore } from '@/overlay/stack'
import { isDockPopoverNamed, useDockPopover } from '@/composables/dock/popovers'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/layout-context/context', async (importOriginal) => {
  const actual = await importOriginal()
  const { shallowRef } = await import('vue')
  const answer = shallowRef({ layout_mode: 'bottom-dock' })
  return { ...actual, useLayoutContext: () => ({ answer }) }
})

vi.mock('@/composables/ui/keyboard', async () => {
  const m = await import('../../../helpers/keyboard-open-mock')
  return m.keyboardOpenMockModule
})

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

vi.mock('@/utils/animations/overlay', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    playEnter: vi.fn(() => completingAnimation()),
    playLeave: vi.fn(() => completingAnimation())
  }
})

vi.mock('@/utils/animations/popover', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    popoverFade: vi.fn(() => completingAnimation()),
    popoverPopIn: vi.fn(() => completingAnimation()),
    popoverPopOut: vi.fn(() => completingAnimation())
  }
})

import DockKey from '@/components/dock/dock-key.vue'
import UiIcon from '@/components/ui-kit/icon.vue'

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
  test('calls onPress with its anchor element', async () => {
    const onPress = vi.fn()
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress }))

    await button().trigger('click')

    const anchor = wrapper.find('[data-testid="dock-key__anchor"]').element
    expect(anchor).toBeInstanceOf(HTMLElement)
    expect(onPress).toHaveBeenCalledExactlyOnceWith(anchor)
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

  test('a vertical key with a badge stacks its icon above the count', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 3, onPress: vi.fn() }), {
      vertical: true
    })

    expect(button().classes()).toContain('ui-kit-btn--vertical')
    expect(wrapper.get('[data-testid="ui-kit-button__badge"]').text()).toBe('3')
  })

  const overflow = () => wrapper.find('[data-testid="ui-kit-button__badge-overflow"]')
  const badgeText = () =>
    wrapper.get('[data-testid="ui-kit-button__badge"]').text().replace(/\s+/g, '')

  test('a vertical key at exactly 99 shows 99 with no overflow flag', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 99, onPress: vi.fn() }), {
      vertical: true
    })

    expect(badgeText()).toBe('99')
    expect(overflow().exists()).toBe(false)
  })

  test.each([100, 5000])('a vertical key with badge %i caps at 99 and flags overflow', (badge) => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge, onPress: vi.fn() }), {
      vertical: true
    })

    expect(badgeText()).toBe('99+')
    expect(overflow().text()).toBe('+')
  })

  test('a non-vertical key keeps a badge above 99 uncapped', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 150, onPress: vi.fn() }, true))

    expect(badgeText()).toBe('150')
    expect(overflow().exists()).toBe(false)
  })

  test('a vertical key without a badge draws no badge or overflow flag', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }), { vertical: true })

    expect(wrapper.find('[data-testid="ui-kit-button__badge"]').exists()).toBe(false)
    expect(overflow().exists()).toBe(false)
  })

  test('a vertical key with a zero badge still stacks', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 0, onPress: vi.fn() }), {
      vertical: true
    })

    expect(button().classes()).toContain('ui-kit-btn--vertical')
  })

  test('a vertical main key without a badge is still stacked', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }, true), { vertical: true })

    expect(button().classes()).toContain('ui-kit-btn--vertical')
  })

  test('a vertical non-main key without a badge is not stacked', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }), { vertical: true })

    expect(button().classes()).not.toContain('ui-kit-btn--vertical')
  })

  test('a non-vertical main key without a badge is not stacked', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }, true))

    expect(button().classes()).not.toContain('ui-kit-btn--vertical')
  })

  test('a vertical key is icon-only even when it is the main key', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }, true), { vertical: true })

    expect(wrapper.find('[data-testid="ui-kit-button__label"]').exists()).toBe(false)
    expect(button().classes()).toContain('ui-kit-btn--icon-only')
  })

  test('a badged vertical main key is icon-only and stacked', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 2, onPress: vi.fn() }, true), {
      vertical: true
    })

    expect(button().classes()).toContain('ui-kit-btn--icon-only')
    expect(button().classes()).toContain('ui-kit-btn--vertical')
  })

  test('a badged key is not stacked unless vertical', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', badge: 3, onPress: vi.fn() }, true))

    expect(button().classes()).not.toContain('ui-kit-btn--vertical')
  })

  test('a main key marked icon_only drops its inline label', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', icon_only: true, onPress: vi.fn() }, true))

    expect(wrapper.find('[data-testid="ui-kit-button__label"]').exists()).toBe(false)
  })

  test('an icon-only key without aria_label is still named by its label', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', icon_only: true, onPress: vi.fn() }, true))

    expect(button().attributes('aria-label')).toBe('Add')
  })

  test('renders the key icon', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }))

    expect(wrapper.findComponent(UiIcon).props('src')).toBe('plus')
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

  test('uses the phone icon', () => {
    mountKey({ kind: 'taro-phone' })

    expect(wrapper.findComponent(UiIcon).props('src')).toBe('phone')
  })

  test('names the taro-phone popover so it can anchor to the key', () => {
    mountKey({ kind: 'taro-phone' })

    expect(isDockPopoverNamed('taro-phone')).toBe(true)
  })

  test('pressing it toggles the registered taro-phone popover', async () => {
    mountKey({ kind: 'taro-phone' })
    const popover_scope = effectScope()
    const popover = popover_scope.run(() => useDockPopover('taro-phone', shallowRef(null)))

    await button().trigger('click')
    expect(popover.is_open.value).toBe(true)

    await button().trigger('click')
    expect(popover.is_open.value).toBe(false)
    popover_scope.stop()
  })
})

describe('DockKey — anchor root', () => {
  test('wraps the button in an anchor element', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Add', onPress: vi.fn() }))

    expect(
      wrapper.get('[data-testid="dock-key__anchor"]').find('[data-testid="dock-key"]').exists()
    ).toBe(true)
  })

  test('a popover key names its popover on the anchor and stops once unmounted', () => {
    mountKey(keySlot({ icon: 'plus', label: 'Open', popover: 'dock-key-test-popover' }))
    expect(isDockPopoverNamed('dock-key-test-popover')).toBe(true)

    wrapper.unmount()
    wrapper = undefined

    expect(isDockPopoverNamed('dock-key-test-popover')).toBe(false)
  })

  test('a more slot names the popovers of its items', () => {
    mountKey({
      kind: 'more',
      items: [{ icon: 'plus', label: 'Pop', popover: 'dock-key-test-more' }]
    })

    expect(isDockPopoverNamed('dock-key-test-more')).toBe(true)
  })

  test('moves its naming when the slot changes to another popover', async () => {
    mountKey(keySlot({ icon: 'plus', label: 'Open', popover: 'dock-key-test-before' }))

    await wrapper.setProps({
      dock_slot: keySlot({ icon: 'plus', label: 'Open', popover: 'dock-key-test-after' })
    })

    expect(isDockPopoverNamed('dock-key-test-before')).toBe(false)
    expect(isDockPopoverNamed('dock-key-test-after')).toBe(true)
  })

  test('moves its naming when the slot changes to a more slot', async () => {
    mountKey(keySlot({ icon: 'plus', label: 'Open', popover: 'dock-key-test-single' }))

    await wrapper.setProps({
      dock_slot: {
        kind: 'more',
        items: [{ icon: 'plus', label: 'Pop', popover: 'dock-key-test-item' }]
      }
    })

    expect(isDockPopoverNamed('dock-key-test-single')).toBe(false)
    expect(isDockPopoverNamed('dock-key-test-item')).toBe(true)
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

  test('picking an item calls its onPick with its anchor element', async () => {
    const onPick = vi.fn()
    mountKey({ kind: 'more', items: items(onPick) })
    await trigger().trigger('click')
    await flushPromises()

    await options()[0].trigger('click')

    expect(onPick).toHaveBeenCalledExactlyOnceWith(
      wrapper.get('[data-testid="dock-key__anchor"]').element
    )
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

  test('picking a popover item opens its popover', async () => {
    const onPick = vi.fn()
    const popover_scope = effectScope()
    const popover = popover_scope.run(() => useDockPopover('x', shallowRef(null)))
    mountKey({ kind: 'more', items: items(onPick) })
    await trigger().trigger('click')
    await flushPromises()

    await options()[2].trigger('click')

    expect(onPick).not.toHaveBeenCalled()
    expect(popover.is_open.value).toBe(true)
    popover_scope.stop()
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
