import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, nextTick } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { useThemeStore } from '@/stores/theme'

const { mockSetStatusBarText } = vi.hoisted(() => ({ mockSetStatusBarText: vi.fn() }))

vi.mock('@/platform/status-bar', () => ({ setStatusBarText: mockSetStatusBarText }))

import { useThemeStatusBarText } from '@/composables/ui/theme-status-bar-text'
import { useStatusBarText } from '@/composables/ui/status-bar-text'

let scope

function mountWithMode(mode) {
  createTestingPinia({ createSpy: vi.fn, stubActions: false, initialState: { theme: { mode } } })
  const theme = useThemeStore()
  scope = effectScope()
  scope.run(() => useThemeStatusBarText())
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
})
