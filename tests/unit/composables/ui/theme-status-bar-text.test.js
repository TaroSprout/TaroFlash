import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, nextTick, ref } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { useThemeStore } from '@/stores/theme'

const { mockSetStatusBarText } = vi.hoisted(() => ({ mockSetStatusBarText: vi.fn() }))

vi.mock('@/platform/status-bar', () => ({ setStatusBarText: mockSetStatusBarText }))

import { useThemeStatusBarText } from '@/composables/ui/theme-status-bar-text'
import { useStatusBarText } from '@/composables/ui/status-bar-text'

let scope

function mountWithMode(mode, active) {
  createTestingPinia({ createSpy: vi.fn, stubActions: false, initialState: { theme: { mode } } })
  const theme = useThemeStore()
  scope = effectScope()
  scope.run(() => (active === undefined ? useThemeStatusBarText() : useThemeStatusBarText(active)))
  return theme
}

describe('useThemeStatusBarText', () => {
  beforeEach(() => {
    mockSetStatusBarText.mockClear()
  })

  afterEach(() => {
    scope?.stop()
    scope = undefined
  })

  test('claims light text in the dark theme', () => {
    mountWithMode('dark')

    expect(mockSetStatusBarText).toHaveBeenCalledExactlyOnceWith('light')
  })

  test('claims dark text in the light theme', () => {
    mountWithMode('light')

    expect(mockSetStatusBarText).toHaveBeenCalledExactlyOnceWith('dark')
  })

  test('follows a theme switch', async () => {
    const theme = mountWithMode('light')

    theme.setMode('dark')
    await nextTick()
    theme.setMode('light')
    await nextTick()

    expect(mockSetStatusBarText.mock.calls).toEqual([['dark'], ['light'], ['dark']])
  })

  test('hands the status bar back to the nav bar when the study session ends', () => {
    const nav_scope = effectScope()
    nav_scope.run(() => useStatusBarText('light'))
    expect(mockSetStatusBarText).toHaveBeenLastCalledWith('light')

    mountWithMode('light')
    expect(mockSetStatusBarText).toHaveBeenLastCalledWith('dark')

    scope.stop()
    scope = undefined
    expect(mockSetStatusBarText).toHaveBeenLastCalledWith('light')

    nav_scope.stop()
  })

  describe('active', () => {
    test('claims nothing while inactive', () => {
      mountWithMode('light', false)

      expect(mockSetStatusBarText).not.toHaveBeenCalled()
    })

    test('takes the claim when it turns active and hands back when it turns inactive', async () => {
      const nav_scope = effectScope()
      nav_scope.run(() => useStatusBarText('light'))
      const active = ref(false)
      mountWithMode('light', active)
      expect(mockSetStatusBarText).toHaveBeenLastCalledWith('light')

      active.value = true
      await nextTick()
      expect(mockSetStatusBarText).toHaveBeenLastCalledWith('dark')

      active.value = false
      await nextTick()
      expect(mockSetStatusBarText).toHaveBeenLastCalledWith('light')

      nav_scope.stop()
    })

    test('releases a held claim when its scope ends', () => {
      const nav_scope = effectScope()
      nav_scope.run(() => useStatusBarText('light'))
      mountWithMode('light', () => true)
      expect(mockSetStatusBarText).toHaveBeenLastCalledWith('dark')

      scope.stop()
      scope = undefined
      expect(mockSetStatusBarText).toHaveBeenLastCalledWith('light')

      nav_scope.stop()
    })
  })
})
