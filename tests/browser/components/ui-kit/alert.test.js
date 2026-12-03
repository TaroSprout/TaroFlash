import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { Alert } from '@tests/support/components/ui-kit/alert/alert'
import '@/styles/main.css'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

// ── Mount helper ──────────────────────────────────────────────────────────────

function makeWrapper(props = {}, overrides = {}) {
  const close = vi.fn()
  const dismiss = vi.fn()
  const wrapper = Alert.mount({
    props,
    attachTo: document.body,
    global: {
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ close, dismiss, ...overrides }) }
    }
  })
  return { wrapper, close, dismiss }
}

beforeEach(() => {
  mockEmitSfx.mockClear()
  document.body.innerHTML = ''
})

// ── cancel ────────────────────────────────────────────────────────────────────

describe('UiAlert — cancel', () => {
  test('cancel resolves false via the overlay context close', async () => {
    const { wrapper, close } = makeWrapper()

    await wrapper.cancel.trigger('click')

    expect(close).toHaveBeenCalledWith(false)
  })
})

// ── confirm ───────────────────────────────────────────────────────────────────

describe('UiAlert — confirm', () => {
  test('confirm resolves true via the overlay context close', async () => {
    const { wrapper, close } = makeWrapper({ confirmLabel: 'Delete it' })

    await wrapper.confirm.trigger('click')

    expect(close).toHaveBeenCalledWith(true)
  })
})

describe('UiAlert — box click', () => {
  test('clicking inside the alert box does not dismiss or close it', async () => {
    const { wrapper, close, dismiss } = makeWrapper({ confirmLabel: 'Delete it' })

    await wrapper.root.trigger('click')

    expect(dismiss).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })
})

// ── arrow-key focus nav ────────────────────────────────────────────────────

describe('UiAlert — arrow-key focus nav', () => {
  test('ArrowRight moves focus from cancel to confirm', async () => {
    const { wrapper } = makeWrapper({ confirmLabel: 'Delete it' })
    wrapper.cancel.element.focus()

    await wrapper.actions.trigger('keydown', { key: 'ArrowRight' })

    expect(document.activeElement).toBe(wrapper.confirm.element)
  })

  test('ArrowLeft moves focus from confirm to cancel', async () => {
    const { wrapper } = makeWrapper({ confirmLabel: 'Delete it' })
    wrapper.confirm.element.focus()

    await wrapper.actions.trigger('keydown', { key: 'ArrowLeft' })

    expect(document.activeElement).toBe(wrapper.cancel.element)
  })

  test('other keys do not move focus', async () => {
    const { wrapper } = makeWrapper({ confirmLabel: 'Delete it' })
    wrapper.cancel.element.focus()

    await wrapper.actions.trigger('keydown', { key: 'Tab' })

    expect(document.activeElement).toBe(wrapper.cancel.element)
  })
})

// ── station ────────────────────────────────────────────────────

describe('UiAlert — station', () => {
  test('stamps the constant data-station="float"', () => {
    const { wrapper } = makeWrapper()
    expect(wrapper.root.attributes('data-station')).toBe('float')
  })
})

// ── mobile layout ───────────────────────────────────────────────────

describe('UiAlert — mobile layout', () => {
  function mountInStack(width, props = {}) {
    const stack = document.createElement('div')
    stack.style.cssText = `container-type: inline-size; container-name: stack; width: ${width}px`
    document.body.appendChild(stack)
    const wrapper = Alert.mount({
      props,
      attachTo: stack,
      global: { provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() } }
    })
    return { wrapper, stack }
  }

  test('alert box keeps its fixed width in a wide stack', () => {
    const { wrapper } = mountInStack(800)
    const alert = wrapper.root.element

    expect(alert.getBoundingClientRect().width).toBe(460)
  })

  test('alert box swaps fixed width for an edge margin in a narrow stack', () => {
    const { wrapper } = mountInStack(400)
    const alert = wrapper.root.element

    expect(alert.getBoundingClientRect().width).toBe(368)
  })

  test('actions row stays horizontal in a wide stack', () => {
    const { wrapper } = mountInStack(800, { confirmLabel: 'Delete it' })
    const actions = wrapper.actions.element

    expect(getComputedStyle(actions).flexDirection).toBe('row')
  })

  test('actions row stacks vertically in a narrow stack', () => {
    const { wrapper } = mountInStack(400, { confirmLabel: 'Delete it' })
    const actions = wrapper.actions.element

    expect(getComputedStyle(actions).flexDirection).toBe('column')
  })
})
