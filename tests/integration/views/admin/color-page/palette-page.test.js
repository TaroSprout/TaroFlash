import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h } from 'vue'
import PalettePage from '@/views/admin/color-page/palette-page.vue'
import { colorTunerKey, useColorTuner } from '@/views/admin/color-page/use-color-tuner'
import { useOverlayStore } from '@/overlay/stack'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const wrappers = []

function mountPage() {
  const Host = defineComponent({
    setup() {
      return () => h(PalettePage)
    }
  })

  const wrapper = mount(Host, {
    global: { provide: { [colorTunerKey]: useColorTuner() } },
    attachTo: document.body
  })
  wrappers.push(wrapper)
  return wrapper
}

function firstSwatch(wrapper) {
  return wrapper.findAll('[data-testid="palette-page__swatch"]')[0]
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
    const name = swatch.find('[data-testid="palette-page__swatch-name"]').text()

    await swatch.trigger('click')

    const editor_name_input = document.body.querySelector(
      '[data-testid="shade-editor__name"] input'
    )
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
    expect(layer.opener()).toBe(swatch.element)
    expect(layer.passes_through(swatch.element)).toBe(true)
    expect(layer.passes_through(document.body)).toBe(false)
  })

  test('re-clicking the open swatch closes the popover with no intermediate open state', async () => {
    const wrapper = mountPage()
    const swatch = firstSwatch(wrapper)

    await swatch.trigger('click')
    expect(document.body.querySelector('[data-testid="shade-editor"]')).not.toBeNull()

    await swatch.trigger('click')

    expect(document.body.querySelector('[data-testid="shade-editor"]')).toBeNull()
  })

  test('the add cell mints a new shade into its own family, not another', async () => {
    const wrapper = mountPage()
    const family_section = wrapper.findAll('[data-testid="palette-page__family"]')[0]
    const family_name = family_section.find('[data-testid="palette-page__family-heading"]').text()

    const before = family_section.findAll('[data-testid="palette-page__swatch"]').length
    await family_section.find('[data-testid="palette-page__add-shade"]').trigger('click')

    const after_section = wrapper.findAll('[data-testid="palette-page__family"]')[0]
    expect(after_section.find('[data-testid="palette-page__family-heading"]').text()).toBe(
      family_name
    )
    expect(after_section.findAll('[data-testid="palette-page__swatch"]').length).toBe(before + 1)
  })
})
