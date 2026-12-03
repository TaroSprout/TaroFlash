import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { defineComponent, h } from 'vue'
import { motionStoreStub } from '@tests/fixtures/motion'
import ShadeEditorComponent from '@/views/admin/color-page/shade-editor.vue'
import { ShadeEditor } from '@tests/support/views/admin/sections/color-page/shade-editor/shade-editor.js'
import { colorTunerKey, useColorTuner } from '@/views/admin/color-page/use-color-tuner'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

const wrappers = []

function mountEditor(shade) {
  const Host = defineComponent({
    setup() {
      return () => h(ShadeEditorComponent, { shade })
    }
  })

  const wrapper = ShadeEditor.mount_within(Host, {
    global: { provide: { [colorTunerKey]: useColorTuner() } },
    attachTo: document.body
  })
  wrappers.push(wrapper)
  return wrapper
}

describe('ShadeEditor', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    wrappers.forEach((w) => w.unmount())
    wrappers.length = 0
    document.body.innerHTML = ''
  })

  // The tuner instance provided here is independent of the shade prop's identity, so bindings look
  // up the shade via a real bound role to exercise the used-in list.
  function boundShade() {
    const tuner = useColorTuner()
    const id = tuner.roleId('light', 'page', 'surface')
    return { tuner, shade: tuner.shadeOf(id) }
  }

  test('shade-editor__bindings is a scroll-region root, not a <ul>, when the shade has usages', () => {
    const { tuner, shade } = boundShade()

    const Host = defineComponent({
      setup() {
        return () => h(ShadeEditorComponent, { shade })
      }
    })
    const wrapper = ShadeEditor.mount_within(Host, {
      global: { provide: { [colorTunerKey]: tuner } },
      attachTo: document.body
    })
    wrappers.push(wrapper)

    const bindings_root = wrapper.bindings
    expect(bindings_root.exists()).toBe(true)
    expect(bindings_root.element.tagName).not.toBe('UL')

    // The rows sit one level deeper, inside a <ul> nested in the scroll-region root.
    const list = wrapper.bindings_list
    expect(list.exists()).toBe(true)
    expect(wrapper.binding_rows.length).toBeGreaterThan(0)
  })

  test('an unused shade shows the unused label instead of the bindings region', () => {
    const wrapper = mountEditor({
      id: 'unused-shade',
      name: 'unused-shade',
      family: 'brown',
      hsl: { h: 0, s: 0, l: 50 }
    })

    expect(wrapper.bindings.exists()).toBe(false)
    expect(wrapper.unused.exists()).toBe(true)
  })
})
