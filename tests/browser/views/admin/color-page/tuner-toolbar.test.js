import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h, nextTick } from 'vue'
import TunerToolbarComponent from '@/views/admin/color-page/tuner-toolbar.vue'
import { TunerToolbar } from '@tests/support/views/admin/sections/color-page/tuner-toolbar/tuner-toolbar.js'
import { colorTunerKey, useColorTuner } from '@/views/admin/color-page/use-color-tuner'
import { useOverlayStore } from '@/overlay/stack'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const wrappers = []

const elementOf = (node) => (node.exists() ? node.element : null)

function mountToolbar() {
  const tuner = useColorTuner()
  const Host = defineComponent({
    setup() {
      return () => h(TunerToolbarComponent)
    }
  })

  const wrapper = TunerToolbar.mount_within(Host, {
    global: { provide: { [colorTunerKey]: tuner } },
    attachTo: document.body
  })
  wrappers.push(wrapper)
  return { wrapper, tuner }
}

beforeEach(mountOverlayLayers)

describe('TunerToolbar', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  afterEach(() => {
    wrappers.forEach((w) => w.unmount())
    wrappers.length = 0
    document.body.innerHTML = ''
  })

  test('the export button opens a light layer anchored below-end of its wrapper', async () => {
    const { wrapper } = mountToolbar()

    await wrapper.export.trigger('click')
    await nextTick()

    const [layer] = useOverlayStore().layers
    const anchor = wrapper.export_anchor.element
    expect(layer.weight).toBe('light')
    expect(layer.placement.side).toBe('bottom-end')
    expect(layer.placement.anchor()).toBe(anchor)
    expect(layer.opener()).toBe(anchor)
  })

  test('closing the export layer from the stack turns the export button off', async () => {
    const { wrapper } = mountToolbar()
    await wrapper.export.trigger('click')
    await nextTick()

    const store = useOverlayStore()
    await store.requestClose(store.layers[0].id, 'outside')
    await nextTick()

    expect(store.layers).toHaveLength(0)
    expect(elementOf(wrapper.export_panel)).toBeNull()
  })

  test('undo is disabled with no history and enabled once a change lands', async () => {
    const { wrapper, tuner } = mountToolbar()
    expect(wrapper.undo.attributes('aria-disabled')).toBe('true')

    tuner.resetAll()
    await nextTick()

    expect(wrapper.undo.attributes('aria-disabled')).toBeUndefined()
  })

  test('clicking undo reverts the last change', async () => {
    const { wrapper, tuner } = mountToolbar()
    tuner.setRole('light', 'page', 'surface', null)
    await nextTick()
    expect(tuner.roleId('light', 'page', 'surface')).toBeNull()

    await wrapper.undo.trigger('click')

    expect(tuner.roleId('light', 'page', 'surface')).not.toBeNull()
  })

  test('redo is disabled until something has been undone, then replays it', async () => {
    const { wrapper, tuner } = mountToolbar()
    tuner.resetAll()
    await nextTick()
    expect(wrapper.redo.attributes('aria-disabled')).toBe('true')

    tuner.undo()
    await nextTick()
    expect(wrapper.redo.attributes('aria-disabled')).toBeUndefined()

    await wrapper.redo.trigger('click')
    expect(wrapper.redo.attributes('aria-disabled')).toBe('true')
  })

  test('reset-all restores the shipped defaults', async () => {
    const { wrapper, tuner } = mountToolbar()
    tuner.setRole('light', 'page', 'surface', null)
    await nextTick()
    expect(tuner.roleId('light', 'page', 'surface')).toBeNull()

    await wrapper.reset_all.trigger('click')

    expect(tuner.roleId('light', 'page', 'surface')).not.toBeNull()
  })

  test('Cmd+Z anywhere outside a text field triggers undo', async () => {
    const { tuner } = mountToolbar()
    tuner.resetAll()
    await nextTick()
    expect(tuner.undo_label.value).not.toBeNull()

    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true })
    )
    await nextTick()

    expect(tuner.undo_label.value).toBeNull()
  })

  test('Cmd+Z while typing in a text field is left to the field, not routed to undo', async () => {
    const { tuner } = mountToolbar()
    tuner.resetAll()
    await nextTick()
    expect(tuner.undo_label.value).not.toBeNull()

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, bubbles: true }))
    await nextTick()

    expect(tuner.undo_label.value).not.toBeNull()
    input.remove()
  })

  test('the export panel is hidden until the export button is pressed, then toggles closed on a second press', async () => {
    const { wrapper } = mountToolbar()
    expect(elementOf(wrapper.export_panel)).toBeNull()

    await wrapper.export.trigger('click')
    expect(elementOf(wrapper.export_panel)).not.toBeNull()

    await wrapper.export.trigger('click')
    expect(elementOf(wrapper.export_panel)).toBeNull()
  })

  test('the export panel text contains the Stations export section', async () => {
    const { wrapper } = mountToolbar()
    await wrapper.export.trigger('click')

    const text_el = wrapper.export_text.element
    expect(text_el.textContent).toContain('Stations')
  })
})
