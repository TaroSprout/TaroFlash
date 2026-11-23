import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockOpen } = vi.hoisted(() => ({ mockOpen: vi.fn() }))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockOpen
}))

import { useAccountAccessClick } from '@/views/settings/use-account-access-click'

// ── Setup ─────────────────────────────────────────────────────────────────────

let app = null

function withSetup(composable) {
  let result
  app = createApp({
    setup() {
      result = composable()
      return () => null
    }
  })
  app.mount(document.createElement('div'))
  return result
}

afterEach(() => {
  app?.unmount()
  app = null
})

beforeEach(() => {
  mockOpen.mockReset()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('useAccountAccessClick', () => {
  test('onAccountAccessClick opens the account-access modal and awaits its response', async () => {
    mockOpen.mockResolvedValueOnce(undefined)
    const { onAccountAccessClick } = withSetup(() => useAccountAccessClick())

    await expect(onAccountAccessClick()).resolves.toBeUndefined()
    expect(mockOpen).toHaveBeenCalledExactlyOnceWith('account-access')
  })
})
