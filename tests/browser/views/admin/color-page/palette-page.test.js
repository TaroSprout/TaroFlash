import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h } from 'vue'
import PalettePageComponent from '@/views/admin/color-page/palette-page.vue'
import { PalettePage } from '@tests/support/views/admin/sections/color-page/palette-page/palette-page.js'
import { ShadeEditor } from '@tests/support/views/admin/sections/color-page/shade-editor/shade-editor.js'
import { colorTunerKey, useColorTuner } from '@/views/admin/color-page/use-color-tuner'
import { useOverlayStore } from '@/overlay/stack'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const wrappers = []

const elementOf = (node) => (node.exists() ? node.element : null)

function mountPage() {
  const Host = defineComponent({
    setup() {
      return () => h(PalettePageComponent)
    }
  })

  const wrapper = PalettePage.mount_within(Host, {
    global: { provide: { [colorTunerKey]: useColorTuner() } },
    attachTo: document.body
  })
  wrappers.push(wrapper)
  return wrapper
}

function firstSwatch(wrapper) {
  return wrapper.swatches[0]
}

beforeEach(mountOverlayLayers)

describe('PalettePage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  afterEach(() => {
    wrappers.forEach((w) => w.unmount())
    wrappers.length = 0
    document.body.innerHTML = ''
  })

  test('clicking a swatch opens the shade-editor popover for that shade', async () => {
    const wrapper = mountPage()
    const swatch = firstSwatch(wrapper)
    const name = swatch.name.text()

    await swatch.trigger('click')

    const editor_name_input = elementOf(ShadeEditor.shown().name_input)
    expect(editor_name_input).not.toBeNull()
    expect(editor_name_input.value).toBe(name)
  })

  test('the shade editor opens as a light layer to the right of the clicked swatch', async () => {
    const wrapper = mountPage()
    const swatch = firstSwatch(wrapper)

    await swatch.trigger('click')

    const [layer] = useOverlayStore().layers
    expect(layer.weight).toBe('light')
    expect(layer.placement.side).toBe('right')
    expect(layer.opener()).toBe(swatch.root.element)
    expect(layer.passes_through(swatch.root.element)).toBe(true)
    expect(layer.passes_through(document.body)).toBe(false)
  })

  test('re-clicking the open swatch closes the popover with no intermediate open state', async () => {
    const wrapper = mountPage()
    const swatch = firstSwatch(wrapper)

    await swatch.trigger('click')
    expect(elementOf(ShadeEditor.shown().root)).not.toBeNull()

    await swatch.trigger('click')

    expect(elementOf(ShadeEditor.shown().root)).toBeNull()
  })

  test('the add cell mints a new shade into its own family, not another', async () => {
    const wrapper = mountPage()
    const family_section = wrapper.families[0]
    const family_name = family_section.heading.text()

    const before = family_section.swatches.length
    await family_section.add_shade.trigger('click')

    const after_section = wrapper.families[0]
    expect(after_section.heading.text()).toBe(family_name)
    expect(after_section.swatches.length).toBe(before + 1)
  })
})
