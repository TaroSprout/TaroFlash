import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const {
  mockEmitSfx,
  mockInvalidateQueries,
  mockCreateSubscription,
  mockRefetch,
  mockConfirm,
  elementsState
} = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockInvalidateQueries: vi.fn(),
  mockCreateSubscription: vi.fn(),
  mockRefetch: vi.fn(),
  mockConfirm: vi.fn(),
  elementsState: {
    is_loading: { value: false },
    is_submitting: { value: false },
    is_ready: { value: true },
    load_error: { value: false }
  }
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

vi.mock('@pinia/colada', () => ({
  useQueryCache: () => ({ invalidateQueries: mockInvalidateQueries })
}))

vi.mock('@/api/billing', () => ({
  useCreateSubscriptionMutation: () => ({ mutateAsync: mockCreateSubscription })
}))

vi.mock('@/api/members', () => ({
  useCurrentMemberQuery: () => ({ refetch: mockRefetch })
}))

vi.mock('@/composables/billing/use-checkout-elements', () => ({
  useCheckoutElements: () => ({
    ...elementsState,
    confirm: mockConfirm
  })
}))

import { useCheckout } from '@/components/billing/checkout-modal/use-checkout'

const SYNC_MAX_ATTEMPTS = 8
const SYNC_INTERVAL_MS = 750
const SUCCESS_DISPLAY_MS = 1400
const SYNC_WINDOW_MS = SYNC_MAX_ATTEMPTS * SYNC_INTERVAL_MS + SUCCESS_DISPLAY_MS

// ── Setup ──────────────────────────────────────────────────────────────────────

let app = null
let captured_veto = null

function withSetup(composable) {
  let result
  captured_veto = null
  app = createApp({
    setup() {
      result = composable()
      return () => null
    }
  })
  const i18n = createI18n({ locale: 'en-us', legacy: false, messages })
  app.use(i18n)
  app.provide(OVERLAY_CONTEXT_KEY, {
    close: vi.fn(),
    dismiss: vi.fn(),
    onCloseRequest: (fn) => {
      captured_veto = fn
    },
    entered: Promise.resolve()
  })
  app.mount(document.createElement('div'))
  return result
}

afterEach(() => {
  app?.unmount()
  app = null
  vi.useRealTimers()
})

beforeEach(() => {
  mockEmitSfx.mockClear()
  mockInvalidateQueries.mockClear()
  mockCreateSubscription.mockReset()
  mockRefetch.mockReset()
  mockConfirm.mockReset()
  elementsState.is_loading.value = false
  elementsState.is_submitting.value = false
  elementsState.is_ready.value = true
  elementsState.load_error.value = false
  captured_veto = null
})

// ── status precedence ──────────────────────────────────────────────────────────

describe('useCheckout — status precedence', () => {
  test('is_success overrides load_error and is_loading once a submit completes', async () => {
    vi.useFakeTimers()
    elementsState.load_error.value = false
    mockConfirm.mockResolvedValue({ status: 'success' })
    mockRefetch.mockResolvedValue({ data: { plan: 'paid' } })
    const { onSubmit, status } = withSetup(() => useCheckout(vi.fn()))

    const submitPromise = onSubmit()
    elementsState.load_error.value = true
    elementsState.is_loading.value = true
    await vi.advanceTimersByTimeAsync(SYNC_WINDOW_MS)
    await submitPromise

    expect(status.value).toBe('success')
  })

  test('load_error overrides loading', () => {
    elementsState.load_error.value = true
    elementsState.is_loading.value = true
    const { status } = withSetup(() => useCheckout(vi.fn()))
    expect(status.value).toBe('error')
  })

  test('is_loading overrides submitting/confirming', () => {
    elementsState.is_loading.value = true
    elementsState.is_submitting.value = true
    const { status } = withSetup(() => useCheckout(vi.fn()))
    expect(status.value).toBe('loading')
  })

  test('is_submitting yields confirming', () => {
    elementsState.is_submitting.value = true
    const { status } = withSetup(() => useCheckout(vi.fn()))
    expect(status.value).toBe('confirming')
  })

  test('falls back to form when nothing else is true', () => {
    const { status } = withSetup(() => useCheckout(vi.fn()))
    expect(status.value).toBe('form')
  })
})

// ── onSubmit — non-success confirm ─────────────────────────────────────────────

describe('useCheckout — onSubmit non-success confirm', () => {
  test('returns without invalidating, syncing, or closing when confirm() is not a success', async () => {
    mockConfirm.mockResolvedValue({ status: 'error', message: 'declined' })
    const close = vi.fn()
    const { onSubmit, status } = withSetup(() => useCheckout(close))

    await onSubmit()

    expect(mockRefetch).not.toHaveBeenCalled()
    expect(mockInvalidateQueries).not.toHaveBeenCalled()
    expect(mockEmitSfx).not.toHaveBeenCalledWith('notice.success')
    expect(close).not.toHaveBeenCalled()
    expect(status.value).toBe('form')
  })
})

// ── onSubmit — successful confirm + sync ───────────────────────────────────────

describe('useCheckout — onSubmit success path', () => {
  test('waitForUpgradeSync stops polling as soon as plan flips to paid', async () => {
    vi.useFakeTimers()
    mockConfirm.mockResolvedValue({ status: 'success' })
    mockRefetch
      .mockResolvedValueOnce({ data: { plan: 'free' } })
      .mockResolvedValueOnce({ data: { plan: 'free' } })
      .mockResolvedValueOnce({ data: { plan: 'paid' } })
    const close = vi.fn()
    const { onSubmit } = withSetup(() => useCheckout(close))

    const submitPromise = onSubmit()
    await vi.advanceTimersByTimeAsync(SYNC_WINDOW_MS)
    await submitPromise

    expect(mockRefetch).toHaveBeenCalledTimes(3)
  })

  test('waitForUpgradeSync gives up after SYNC_MAX_ATTEMPTS (8) polls', async () => {
    vi.useFakeTimers()
    mockConfirm.mockResolvedValue({ status: 'success' })
    mockRefetch.mockResolvedValue({ data: { plan: 'free' } })
    const close = vi.fn()
    const { onSubmit } = withSetup(() => useCheckout(close))

    const submitPromise = onSubmit()
    await vi.advanceTimersByTimeAsync(SYNC_WINDOW_MS)
    await submitPromise

    expect(mockRefetch).toHaveBeenCalledTimes(8)
  })

  test('invalidates the billing cache key, plays success_1, then auto-closes with {upgraded:true}', async () => {
    vi.useFakeTimers()
    mockConfirm.mockResolvedValue({ status: 'success' })
    mockRefetch.mockResolvedValue({ data: { plan: 'paid' } })
    const close = vi.fn()
    const { onSubmit, status } = withSetup(() => useCheckout(close))

    const submitPromise = onSubmit()
    await vi.advanceTimersByTimeAsync(SYNC_WINDOW_MS)
    await submitPromise

    expect(mockInvalidateQueries).toHaveBeenCalledWith({ key: ['billing'] })
    expect(mockEmitSfx).toHaveBeenCalledWith('notice.success')
    expect(close).toHaveBeenCalledWith({ upgraded: true })
    expect(status.value).toBe('success')
  })

  // Resubscribing clears the downgrade-grace lock, so the deck list's
  // is_locked flags need a refetch alongside billing
  test('also invalidates the decks cache key so the downgrade-grace lock clears', async () => {
    vi.useFakeTimers()
    mockConfirm.mockResolvedValue({ status: 'success' })
    mockRefetch.mockResolvedValue({ data: { plan: 'paid' } })
    const { onSubmit } = withSetup(() => useCheckout(vi.fn()))

    const submitPromise = onSubmit()
    await vi.advanceTimersByTimeAsync(SYNC_WINDOW_MS)
    await submitPromise

    expect(mockInvalidateQueries).toHaveBeenCalledWith({ key: ['decks'] })
  })
})

// ── onMounted / onBeforeUnmount sfx ─────────────────────────────────────────────

describe('useCheckout — mount/unmount chimes', () => {
  test('plays dialog.open-chime on mount', () => {
    withSetup(() => useCheckout(vi.fn()))
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.open-chime')
  })

  test('plays dialog.close on unmount', () => {
    withSetup(() => useCheckout(vi.fn()))
    app.unmount()
    expect(mockEmitSfx).toHaveBeenCalledWith('dialog.close')
  })
})

// ── overlay onCloseRequest veto wiring ────────────────────────────────────────

describe('useCheckout — request-close veto', () => {
  test('vetoes (blocks) the close request while status is confirming', () => {
    elementsState.is_submitting.value = true
    withSetup(() => useCheckout(vi.fn()))

    expect(captured_veto()).toBe(false)
  })

  test('allows the close request in every other status', () => {
    withSetup(() => useCheckout(vi.fn()))

    expect(captured_veto()).toBe(true)
  })

  test('still allows the close request during the success status', async () => {
    vi.useFakeTimers()
    mockConfirm.mockResolvedValue({ status: 'success' })
    mockRefetch.mockResolvedValue({ data: { plan: 'paid' } })
    const { onSubmit } = withSetup(() => useCheckout(vi.fn()))

    const submitPromise = onSubmit()
    await vi.advanceTimersByTimeAsync(SYNC_WINDOW_MS)
    await submitPromise

    expect(captured_veto()).toBe(true)
  })
})
