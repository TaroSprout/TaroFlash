import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { defineComponent, h, ref, useAttrs } from 'vue'

const { mockUseMatchMedia } = vi.hoisted(() => ({
  mockUseMatchMedia: vi.fn()
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: mockUseMatchMedia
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
  setup: () => () => h('div', { 'data-testid': 'page-settings-panel-stub' })
})

import PageSettings from '@/views/deck/mode-toolbar/page-settings.vue'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { useOverlayStore } from '@/overlay/stack'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

let pinia
let mounted = []

function makeShell({ is_open = false } = {}) {
  const is_page_settings_open = ref(is_open)
  const openPageSettings = vi.fn(() => {
    is_page_settings_open.value = true
  })
  const closePageSettings = vi.fn(() => {
    is_page_settings_open.value = false
  })
  return { is_page_settings_open, openPageSettings, closePageSettings }
}

async function mountPageSettings(shell = makeShell(), { is_mobile = false } = {}) {
  mockUseMatchMedia.mockReturnValue(ref(is_mobile))
  pinia = createPinia()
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

describe('PageSettings (mode-toolbar)', () => {
  beforeEach(() => {
    mockUseMatchMedia.mockReset()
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

  test('opens as a light layer below its trigger', async () => {
    const { wrapper } = await mountPageSettings(makeShell({ is_open: true }))

    const [layer] = useOverlayStore(pinia).layers
    expect(layer.weight).toBe('light')
    expect(layer.placement.side).toBe('bottom')
    expect(layer.placement.anchor()).toBe(wrapper.find('[data-testid="page-settings"]').element)
  })

  test('the panel stamps the constant data-station="float"', async () => {
    await mountPageSettings(makeShell({ is_open: true }))

    expect(inDocument('[data-testid="page-settings__panel"]').attributes('data-station')).toBe(
      'float'
    )
  })

  // ── desktop_open gating ───────────────────────────────────────

  test('desktop_open is false on mobile even when is_page_settings_open is true', async () => {
    await mountPageSettings(makeShell({ is_open: true }), { is_mobile: true })

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
  })

  test('desktop_open is true above mobile when is_page_settings_open is true', async () => {
    await mountPageSettings(makeShell({ is_open: true }), { is_mobile: false })

    expect(useOverlayStore(pinia).layers).toHaveLength(1)
  })

  test('desktop_open is false above mobile when is_page_settings_open is false', async () => {
    await mountPageSettings(makeShell({ is_open: false }), { is_mobile: false })

    expect(useOverlayStore(pinia).layers).toHaveLength(0)
  })

  // ── data-active on trigger tracks desktop_open ─────────────────────────────

  test('trigger data-active reflects desktop_open, not raw is_page_settings_open', async () => {
    const { wrapper } = await mountPageSettings(makeShell({ is_open: true }), { is_mobile: true })

    expect(wrapper.find('[data-testid="page-settings__trigger"]').attributes('data-active')).toBe(
      'false'
    )
  })

  // ── Panel content delegation ────────────────────────────────────────────────

  test('renders page-settings-panel inside the popover', async () => {
    await mountPageSettings(makeShell({ is_open: true }))

    expect(inDocument('[data-testid="page-settings-panel-stub"]').exists()).toBe(true)
  })

  // ── Close handler ─────────────────────────────────────────────────

  test.each(['esc', 'outside'])('a %s close request calls closePageSettings', async (reason) => {
    const { shell } = await mountPageSettings(makeShell({ is_open: true }))
    const store = useOverlayStore(pinia)

    await store.requestClose(store.layers[0].id, reason)
    await flushPromises()

    expect(shell.closePageSettings).toHaveBeenCalledOnce()
  })
})
