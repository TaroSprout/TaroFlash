import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { defineComponent, h } from 'vue'
import RoleSpecimenComponent from '@/views/admin/color-page/role-specimen.vue'
import { RoleSpecimen } from '@tests/support/views/admin/sections/color-page/role-specimen/role-specimen.js'
import { colorTunerKey, useColorTuner } from '@/views/admin/color-page/use-color-tuner'

vi.mock('@floating-ui/vue', () => ({
  autoUpdate: vi.fn(() => () => {})
}))

const wrappers = []

const elementOf = (node) => (node.exists() ? node.element : null)

function mountSpecimen(props = {}) {
  const Host = defineComponent({
    setup() {
      return () =>
        h(RoleSpecimenComponent, {
          mode: 'light',
          station: 'page',
          active_role: null,
          ...props
        })
    }
  })

  const wrapper = RoleSpecimen.mount_within(Host, {
    global: { provide: { [colorTunerKey]: useColorTuner() } },
    attachTo: document.body
  })
  wrappers.push(wrapper)
  return wrapper
}

beforeEach(mountOverlayLayers)

describe('RoleSpecimen', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    wrappers.forEach((w) => w.unmount())
    wrappers.length = 0
    document.body.innerHTML = ''
  })

  test('renders exactly ten regions', () => {
    const wrapper = mountSpecimen()
    expect(wrapper.regions).toHaveLength(10)
  })

  test('line sits at the outer inset, surface inset inside it', () => {
    const wrapper = mountSpecimen()
    const regions = wrapper.regions

    const line = regions.find((r) => r.attributes('data-role') === 'line')
    const surface = regions.find((r) => r.attributes('data-role') === 'surface')

    expect(line.classes()).toContain('inset-0')
    expect(surface.classes()).toContain('inset-1')
  })

  test('clicking the line region emits pick with role "line" and the element', async () => {
    const wrapper = mountSpecimen()
    const regions = wrapper.regions
    const line = regions.find((r) => r.attributes('data-role') === 'line')

    await line.trigger('click')

    const emitted = wrapper.emitted('pick')
    expect(emitted).toHaveLength(1)
    expect(emitted[0][0]).toBe('line')
    expect(emitted[0][1]).toBeInstanceOf(HTMLElement)
  })

  test("each region's hover badge shows its own role name", async () => {
    const wrapper = mountSpecimen()
    const regions = wrapper.regions
    const well = regions.find((r) => r.attributes('data-role') === 'well')

    await well.trigger('pointerenter')

    const badge = elementOf(wrapper.region_badge)
    expect(badge).not.toBeNull()
    expect(badge.textContent.trim()).toBe('well')
  })
})
