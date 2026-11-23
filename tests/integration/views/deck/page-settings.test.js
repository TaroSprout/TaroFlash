import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { defineComponent, h, ref, useAttrs } from 'vue'

vi.mock('@/utils/animations/overlay', () => ({
  playEnter: vi.fn(() => ({ done: Promise.resolve() })),
  playLeave: vi.fn(() => ({ done: Promise.resolve() }))
}))

vi.mock('@/utils/animations/popover', () => ({
  popoverFade: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopIn: vi.fn(() => ({ done: Promise.resolve() })),
  popoverPopOut: vi.fn(() => ({ done: Promise.resolve() }))
}))

// UiButton emits 'press' on click so parent @press handlers fire.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['press'],
  setup(_p, { slots, emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'button',
        {
          ...attrs,
          onClick: () => emit('press')
        },
        slots.default?.()
      )
  }
})

const PageSettingsPanelStub = defineComponent({
  name: 'PageSettingsPanel',
  setup: () => slotStub('page-settings-panel-stub')
})

import PageSettings from '@/views/deck/page-settings.vue'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { useOverlayStore } from '@/overlay/stack'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { slotStub } from '@tests/helpers/slot-stub'

let pinia
let mounted = []

function makeShell({ is_open = false } = {}) {
  const is_desktop_page_settings_open = ref(is_open)
  const openPageSettings = vi.fn(() => {
    is_desktop_page_settings_open.value = true
  })
  const closePageSettings = vi.fn(() => {
    is_desktop_page_settings_open.value = false
  })
  return { is_desktop_page_settings_open, openPageSettings, closePageSettings }
}

async function mountPageSettings(shell = makeShell()) {
  pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
  const wrapper = mount(PageSettings, {
    attachTo: document.body,
    global: {
      plugins: [pinia],
      provide: { [deckViewShellKey]: shell },
      stubs: { UiButton: UiButtonStub, PageSettingsPanel: PageSettingsPanelStub }
    }
  })
  mounted.push(wrapper)
  await flushPromises()
  return { wrapper, shell }
}

const inDocument = (selector) => new DOMWrapper(document.body).find(selector)

describe('PageSettings', () => {
  beforeEach(() => {
    mountOverlayLayers()
  })

  afterEach(() => {
    while (mounted.length > 0) mounted.pop().unmount()
    removeOverlayLayers()
  })

  // ── Trigger toggle ────────────────────────────────────────────────────────

  test('clicking the trigger opens the shared page settings state and the layer', async () => {
    const { wrapper, shell } = await mountPageSettings()

    await wrapper.find('[data-testid="page-settings__trigger"]').trigger('click')
    await flushPromises()

    expect(shell.openPageSettings).toHaveBeenCalledOnce()
    expect(useOverlayStore(pinia).layers).toHaveLength(1)
  })

  test('clicking the trigger again closes it', async () => {
    const { wrapper, shell } = await mountPageSettings()
    const trigger = wrapper.find('[data-testid="page-settings__trigger"]')

    await trigger.trigger('click')
    await trigger.trigger('click')
    await flushPromises()

    expect(shell.closePageSettings).toHaveBeenCalledOnce()
    expect(useOverlayStore(pinia).layers).toHaveLength(0)
  })

  test('opens as a light layer to the right of its trigger', async () => {
    const { wrapper } = await mountPageSettings(makeShell({ is_open: true }))

    const [layer] = useOverlayStore(pinia).layers
    expect(layer.weight).toBe('light')
    expect(layer.placement.side).toBe('right-start')
    expect(layer.placement.anchor()).toBe(wrapper.find('[data-testid="page-settings"]').element)
  })

  test('the panel stamps the constant data-station="float"', async () => {
    await mountPageSettings(makeShell({ is_open: true }))

    expect(inDocument('[data-testid="page-settings__panel"]').attributes('data-station')).toBe(
      'float'
    )
  })

  test('opens no layer while the shell flag is false', async () => {
    await mountPageSettings(makeShell({ is_open: false }))

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
  })

  test('trigger data-active follows the shell flag', async () => {
    const { wrapper, shell } = await mountPageSettings()
    const trigger = wrapper.find('[data-testid="page-settings__trigger"]')
    expect(trigger.attributes('data-active')).toBe('false')

    shell.openPageSettings()
    await flushPromises()

    expect(trigger.attributes('data-active')).toBe('true')
  })

  // ── Panel content delegation ────────────────────────────────────────────────

  test('renders page-settings-panel inside the popover', async () => {
    await mountPageSettings(makeShell({ is_open: true }))

    expect(inDocument('[data-testid="page-settings-panel-stub"]').exists()).toBe(true)
  })

  test.each(['esc', 'outside'])('a %s close request calls closePageSettings', async (reason) => {
    const { shell } = await mountPageSettings(makeShell({ is_open: true }))
    const store = useOverlayStore(pinia)

    await store.requestClose(store.layers[0].id, reason)
    await flushPromises()

    expect(shell.closePageSettings).toHaveBeenCalledOnce()
  })
})
