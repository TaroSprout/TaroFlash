import { describe, test, expect, vi } from 'vite-plus/test'
import { createTestingPinia } from '@pinia/testing'
import { DarkmodeApp } from '@tests/support/components/taro-phone/apps/darkmode-app/darkmode-app.js'
import { useThemeStore } from '@/stores/theme'

vi.mock('@/platform/media-query', () => ({
  useMatchMedia: () => ({ value: false })
}))

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

function makeWrapper() {
  return DarkmodeApp.mount({
    global: { plugins: [createTestingPinia({ createSpy: vi.fn, stubActions: false })] }
  })
}

describe('DarkmodeApp — theme cycling', () => {
  test('clicking calls theme_store.cycle() directly with no useTaroPhoneStore interaction', async () => {
    const app = makeWrapper()
    const theme_store = useThemeStore()
    expect(theme_store.mode).toBe('system')

    await app.button.trigger('click')

    // useMatchMedia is mocked to always report `false`, so is_system_dark is
    // false and the cycle order is system -> dark -> light -> system.
    expect(theme_store.mode).toBe('dark')
  })

  test('a second click continues cycling the theme', async () => {
    const app = makeWrapper()
    const theme_store = useThemeStore()

    await app.button.trigger('click')
    await app.button.trigger('click')

    expect(theme_store.mode).toBe('light')
  })

  test('plays the ui.select sfx on click', async () => {
    const app = makeWrapper()
    await app.button.trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
  })
})
