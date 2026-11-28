import { describe, test, expect } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import DialogCardToolbar from '@/components/layout-kit/dialog-card/dialog-card-toolbar.vue'
import { slotStub } from '@tests/helpers/slot-stub'

describe('DialogCardToolbar', () => {
  test('renders its slot content inside the toolbar', () => {
    const wrapper = mount(DialogCardToolbar, { slots: { default: slotStub('toolbar-content') } })

    expect(
      wrapper.find('[data-testid="dialog-card__toolbar"] [data-testid="toolbar-content"]').exists()
    ).toBe(true)
  })

  test('marks itself so the card can detect a toolbar', () => {
    const wrapper = mount(DialogCardToolbar, { slots: { default: slotStub('toolbar-content') } })

    expect(
      wrapper.find('[data-testid="dialog-card__toolbar"]').attributes('data-dialog-card-toolbar')
    ).toBe('')
  })
})
