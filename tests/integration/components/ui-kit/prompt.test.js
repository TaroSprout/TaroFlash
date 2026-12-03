import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { Prompt } from '@tests/support/components/ui-kit/prompt/prompt'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

vi.mock('@floating-ui/vue', async (importOriginal) => ({
  ...(await importOriginal()),
  useFloating: vi.fn(() => ({
    floatingStyles: { value: {} },
    update: vi.fn()
  })),
  flip: vi.fn(() => ({})),
  offset: vi.fn(() => ({})),
  autoUpdate: vi.fn(() => () => {})
}))

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

// ── Mount helper ──────────────────────────────────────────────────────────────

function makeWrapper(props = {}, overrides = {}) {
  const close = vi.fn()
  const dismiss = vi.fn()
  const wrapper = Prompt.mount({
    props: {
      title: 'Name it',
      confirmLabel: 'Create',
      ...props
    },
    attachTo: document.body,
    global: {
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ close, dismiss, ...overrides }) }
    }
  })
  return { wrapper, close, dismiss }
}

// The error message renders via UiTooltip, which teleports its content to
// <body> rather than into the component's own subtree.
function errorTooltipText() {
  const tooltip = Tooltip.shown()
  return tooltip.exists ? tooltip.root.element.textContent : ''
}

beforeEach(() => {
  mockEmitSfx.mockClear()
  document.body.innerHTML = ''
  mountOverlayLayers()
})

// ── confirm ───────────────────────────────────────────────────────────────────

describe('UiPrompt — confirm', () => {
  test('confirm resolves the trimmed string, not the raw input value', async () => {
    const { wrapper, close } = makeWrapper()
    await wrapper.input.setValue('  My Preset  ')

    await wrapper.confirm.trigger('click')

    expect(close).toHaveBeenCalledWith('My Preset')
  })

  test('a whitespace-only value blocks confirm — close is never called', async () => {
    const { wrapper, close } = makeWrapper()
    await wrapper.input.setValue('   ')

    await wrapper.confirm.trigger('click')

    expect(close).not.toHaveBeenCalled()
  })

  test('an empty value blocks confirm — close is never called', async () => {
    const { wrapper, close } = makeWrapper()

    await wrapper.confirm.trigger('click')

    expect(close).not.toHaveBeenCalled()
  })

  test('the required error is absent before the field is touched, even though the value is empty', () => {
    makeWrapper()
    expect(errorTooltipText()).toBe('')
  })

  test('the required error surfaces only after a blocked confirm makes the field dirty', async () => {
    const { wrapper } = makeWrapper()

    await wrapper.confirm.trigger('click')

    expect(errorTooltipText()).toContain('Enter a name')
  })

  test('typing then clearing the field also surfaces the required error (dirty via @input)', async () => {
    const { wrapper } = makeWrapper()

    await wrapper.input.setValue('a')
    await wrapper.input.setValue('')

    expect(errorTooltipText()).toContain('Enter a name')
  })
})

// ── sound effects ──────────────────────────────────────────────────

describe('UiPrompt — sound effects', () => {
  test('confirm plays confirmAudio when provided', async () => {
    const { wrapper } = makeWrapper({ confirmAudio: 'card.delete' })
    await wrapper.input.setValue('My Preset')

    await wrapper.confirm.trigger('click')

    expect(mockEmitSfx).toHaveBeenCalledWith('card.delete')
  })

  test('confirm stays silent when confirmAudio is omitted', async () => {
    const { wrapper } = makeWrapper()
    await wrapper.input.setValue('My Preset')
    mockEmitSfx.mockClear()

    await wrapper.confirm.trigger('click')

    // UiButton names no press role of its own, and prompt.vue adds nothing on
    // top, so an omitted confirmAudio means the click is silent.
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('cancel plays cancelAudio when provided', async () => {
    const { wrapper } = makeWrapper({ cancelAudio: 'ui.deselect' })

    await wrapper.cancel.trigger('click')

    expect(mockEmitSfx).toHaveBeenCalledWith('ui.deselect')
  })

  test('cancel stays silent when cancelAudio is omitted', async () => {
    const { wrapper } = makeWrapper()
    mockEmitSfx.mockClear()

    await wrapper.cancel.trigger('click')

    expect(mockEmitSfx).not.toHaveBeenCalled()
  })
})

// ── message ──────────────────────────────────────────────────────────────────

describe('UiPrompt — message', () => {
  test('renders the message paragraph when provided', () => {
    const { wrapper } = makeWrapper({ message: 'This forks the deck onto a new preset.' })
    expect(wrapper.message.text()).toBe('This forks the deck onto a new preset.')
  })

  test('renders no message paragraph when omitted', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.message.exists()).toBe(false)
  })
})

// ── station ────────────────────────────────────────────────────

describe('UiPrompt — station', () => {
  test('stamps the constant data-station="window"', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.attr('data-station')).toBe('window')
  })
})

// ── cancel ────────────────────────────────────────────────────────────────────

describe('UiPrompt — cancel', () => {
  test('cancel resolves undefined', async () => {
    const { wrapper, close } = makeWrapper()

    await wrapper.cancel.trigger('click')

    expect(close).toHaveBeenCalledWith(undefined)
  })

  test('cancel does not require a non-empty value', async () => {
    const { wrapper, close } = makeWrapper()

    await wrapper.cancel.trigger('click')

    expect(close).toHaveBeenCalledTimes(1)
  })
})

describe('UiPrompt — box click', () => {
  test('clicking inside the prompt box does not dismiss or close it', async () => {
    const { wrapper, close, dismiss } = makeWrapper()

    await wrapper.trigger('click')

    expect(dismiss).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })
})

// ── initial value ─────────────────────────────────────────────────────────────

describe('UiPrompt — initialValue', () => {
  test('seeds the input with initialValue', () => {
    const { wrapper } = makeWrapper({ initialValue: 'Aggressive' })
    expect(wrapper.input.element.value).toBe('Aggressive')
  })

  test('confirming an untouched initialValue resolves it trimmed', async () => {
    const { wrapper, close } = makeWrapper({ initialValue: '  Aggressive  ' })

    await wrapper.confirm.trigger('click')

    expect(close).toHaveBeenCalledWith('Aggressive')
  })
})
