import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { setActivePinia, createPinia } from 'pinia'
import { defineComponent, h } from 'vue'
import RolesPageComponent from '@/views/admin/color-page/roles-page.vue'
import { RolesPage } from '@tests/support/views/admin/sections/color-page/roles-page/roles-page.js'
import { RoleEditor } from '@tests/support/views/admin/sections/color-page/role-editor/role-editor.js'
import { colorTunerKey, useColorTuner } from '@/views/admin/color-page/use-color-tuner'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const wrappers = []

const elementOf = (section) => (section.exists ? section.root.element : null)

function mountPage() {
  const Host = defineComponent({
    setup() {
      return () => h(RolesPageComponent)
    }
  })

  const wrapper = RolesPage.mount_within(Host, {
    global: { provide: { [colorTunerKey]: useColorTuner() } },
    attachTo: document.body
  })
  wrappers.push(wrapper)
  return wrapper
}

function firstRegion(wrapper) {
  return wrapper.regions[0]
}

beforeEach(mountOverlayLayers)

describe('RolesPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })

  afterEach(() => {
    wrappers.forEach((w) => w.unmount())
    wrappers.length = 0
    document.body.innerHTML = ''
  })

  test('renders one role-specimen per mode/station combination (2 modes x 4 stations = 8)', () => {
    const wrapper = mountPage()
    expect(wrapper.specimens).toHaveLength(8)
  })

  test('clicking a region opens the role-editor popover for that mode/station/role', async () => {
    const wrapper = mountPage()
    const region = firstRegion(wrapper)
    const role_name = region.attributes('data-role')

    await region.trigger('click')

    const editor = RoleEditor.shown()
    expect(elementOf(editor)).not.toBeNull()
    expect(editor.heading.element.textContent.trim()).toBe(role_name)
  })

  test('re-clicking the open region closes the popover with no intermediate open state', async () => {
    const wrapper = mountPage()
    const region = firstRegion(wrapper)

    await region.trigger('click')
    expect(elementOf(RoleEditor.shown())).not.toBeNull()

    await region.trigger('click')
    expect(elementOf(RoleEditor.shown())).toBeNull()
  })

  test('clicking a different region while one is open switches the editor straight to the new role', async () => {
    const wrapper = mountPage()
    const regions = wrapper.regions
    const first = regions[0]
    const second = regions[1]
    const second_role = second.attributes('data-role')

    await first.trigger('click')
    await second.trigger('click')

    const editor = RoleEditor.shown()
    expect(elementOf(editor)).not.toBeNull()
    expect(editor.heading.element.textContent.trim()).toBe(second_role)
  })
})
