import { describe, test, expect, vi } from 'vite-plus/test'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import DialogCardClose from '@/components/layout-kit/dialog-card/dialog-card-close.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

const LabelButtonStub = {
  setup(_props, { slots }) {
    return () => h('button', { 'data-testid': 'dialog-card__close' }, slots.default?.())
  }
}

function mountClose(props = {}, dismiss = vi.fn(), stubs = {}) {
  return mount(DialogCardClose, {
    props,
    global: {
      stubs,
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss }) }
    }
  })
}

describe('DialogCardClose', () => {
  test('pressing it dismisses the layer with no arguments', async () => {
    const dismiss = vi.fn()
    const wrapper = mountClose({}, dismiss)

    await wrapper.find('[data-testid="dialog-card__close"]').trigger('click')

    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(dismiss.mock.calls[0]).toEqual([])
  })

  test('shows the default close label when none is passed', () => {
    const wrapper = mountClose({}, vi.fn(), { UiButton: LabelButtonStub })
    expect(wrapper.find('[data-testid="dialog-card__close"]').text()).toBe('Close')
  })

  test('a label prop replaces the default label', () => {
    const wrapper = mountClose({ label: 'Done' }, vi.fn(), { UiButton: LabelButtonStub })
    expect(wrapper.find('[data-testid="dialog-card__close"]').text()).toBe('Done')
  })

  test('is enabled by default', () => {
    const wrapper = mountClose()
    expect(
      wrapper.find('[data-testid="dialog-card__close"]').attributes('aria-disabled')
    ).toBeUndefined()
  })

  test('disabled blocks the button and its dismissal', async () => {
    const dismiss = vi.fn()
    const wrapper = mountClose({ disabled: true }, dismiss)
    const button = wrapper.find('[data-testid="dialog-card__close"]')

    await button.trigger('click')

    expect(button.attributes('aria-disabled')).toBe('true')
    expect(dismiss).not.toHaveBeenCalled()
  })

  test('renders as a neutral button', () => {
    const wrapper = mountClose()
    expect(wrapper.findComponent(UiButton).props('neutral')).toBe(true)
  })

  test('uses the dialog.close press channel by default', () => {
    const wrapper = mountClose()
    expect(wrapper.findComponent(UiButton).props('sfx')).toEqual({ press: 'dialog.close' })
  })

  test('sfx.close overrides the press channel', () => {
    const wrapper = mountClose({ sfx: { close: 'ui.press' } })
    expect(wrapper.findComponent(UiButton).props('sfx')).toEqual({ press: 'ui.press' })
  })
})
