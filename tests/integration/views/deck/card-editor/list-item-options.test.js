import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'

vi.mock('@/utils/animations/button-tap', () => ({
  playButtonTap: vi.fn(),
  playButtonSweep: vi.fn(),
  BUTTON_TAP_DURATION: 0.1
}))

// UiButton stub: forward attrs (including data-testid) onto the rendered button.
// Map onClick → emit('press') so @press handlers in the parent component fire.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['press'],
  setup(_p, { slots, emit }) {
    const attrs = useAttrs()
    return () => h('button', { ...attrs, onClick: () => emit('press') }, slots.default?.())
  }
})

import { ListItemOptions } from '@tests/support/views/deck/sections/card-editor/list-item-options/list-item-options'

function mountOptions(props = {}) {
  return ListItemOptions.mount({
    props,
    global: {
      stubs: { UiButton: UiButtonStub }
    }
  })
}

describe('ListItemOptions', () => {
  // ── Event emissions ────────────────────────────────────────────────────────

  test('clicking the move button emits move', async () => {
    const wrapper = mountOptions()

    const buttons = wrapper.buttons
    await buttons[0].trigger('click')

    expect(wrapper.emitted('move')).toHaveLength(1)
  })

  test('clicking the delete button emits delete', async () => {
    const wrapper = mountOptions()

    const buttons = wrapper.buttons
    await buttons[1].trigger('click')

    expect(wrapper.emitted('delete')).toHaveLength(1)
  })
})
