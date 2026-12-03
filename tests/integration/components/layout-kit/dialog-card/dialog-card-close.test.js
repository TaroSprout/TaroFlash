import { describe, test, expect, vi } from 'vite-plus/test'
import { h } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { DialogCardClose } from '@tests/support/components/layout-kit/dialog-card/dialog-card-close/dialog-card-close'

const LabelButtonStub = {
  setup(_props, { slots }) {
    return () => h('button', { 'data-testid': 'dialog-card__close' }, slots.default?.())
  }
}

function closeOptions(props = {}, dismiss = vi.fn(), stubs = {}) {
  return {
    props,
    stubs,
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss }) }
    }
  }
}

describe('DialogCardClose', () => {
  test('pressing it dismisses the layer with no arguments', async () => {
    const dismiss = vi.fn()
    const close = DialogCardClose.mount(closeOptions({}, dismiss))

    await close.close.trigger('click')

    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(dismiss.mock.calls[0]).toEqual([])
  })

  test('shows the default close label when none is passed', () => {
    const close = DialogCardClose.mount(closeOptions({}, vi.fn(), { UiButton: LabelButtonStub }))
    expect(close.close.text()).toBe('Close')
  })

  test('a label prop replaces the default label', () => {
    const close = DialogCardClose.mount(
      closeOptions({ label: 'Done' }, vi.fn(), { UiButton: LabelButtonStub })
    )
    expect(close.close.text()).toBe('Done')
  })

  test('is enabled by default', () => {
    const close = DialogCardClose.mount(closeOptions())
    expect(close.close.attributes('aria-disabled')).toBeUndefined()
  })

  test('disabled blocks the button and its dismissal', async () => {
    const dismiss = vi.fn()
    const close = DialogCardClose.mount(closeOptions({ disabled: true }, dismiss))
    const button = close.close

    await button.trigger('click')

    expect(button.attributes('aria-disabled')).toBe('true')
    expect(dismiss).not.toHaveBeenCalled()
  })

  test('renders as a neutral button', () => {
    const close = DialogCardClose.mount(closeOptions())
    expect(close.button.props('neutral')).toBe(true)
  })

  test('uses the dialog.close press channel by default', () => {
    const close = DialogCardClose.mount(closeOptions())
    expect(close.button.props('sfx')).toEqual({ press: 'dialog.close' })
  })

  test('sfx.close overrides the press channel', () => {
    const close = DialogCardClose.mount(closeOptions({ sfx: { close: 'ui.press' } }))
    expect(close.button.props('sfx')).toEqual({ press: 'ui.press' })
  })
})
