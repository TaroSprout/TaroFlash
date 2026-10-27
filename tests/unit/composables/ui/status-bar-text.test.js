import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { effectScope, nextTick, ref } from 'vue'

const { mockSetStatusBarText } = vi.hoisted(() => ({ mockSetStatusBarText: vi.fn() }))

vi.mock('@/platform/status-bar', () => ({ setStatusBarText: mockSetStatusBarText }))

import { useStatusBarText } from '@/composables/ui/status-bar-text'

let scopes = []

function claim(text) {
  const scope = effectScope()
  scope.run(() => useStatusBarText(text))
  scopes.push(scope)
  return scope
}

describe('useStatusBarText', () => {
  beforeEach(() => {
    mockSetStatusBarText.mockClear()
  })

  afterEach(() => {
    scopes.forEach((scope) => scope.stop())
    scopes = []
  })

  test('applies a plain value claim immediately', () => {
    claim('light')

    expect(mockSetStatusBarText).toHaveBeenCalledExactlyOnceWith('light')
  })

  test('re-applies when a ref claim changes', async () => {
    const text = ref('dark')
    claim(text)

    text.value = 'light'
    await nextTick()

    expect(mockSetStatusBarText.mock.calls).toEqual([['dark'], ['light']])
  })

  test('the latest claim wins over an earlier one', () => {
    claim('light')
    claim('dark')

    expect(mockSetStatusBarText).toHaveBeenLastCalledWith('dark')
  })

  test('a buried claim changing does not override the top claim', async () => {
    const buried = ref('dark')
    claim(buried)
    claim('light')
    mockSetStatusBarText.mockClear()

    buried.value = 'light'
    await nextTick()
    buried.value = 'dark'
    await nextTick()

    expect(mockSetStatusBarText).not.toHaveBeenCalled()
  })

  test('releasing the top claim hands the text back to the one under it', () => {
    claim('dark')
    const top = claim('light')
    mockSetStatusBarText.mockClear()

    top.stop()

    expect(mockSetStatusBarText).toHaveBeenCalledExactlyOnceWith('dark')
  })

  test('releasing a buried claim keeps the top claim applied', () => {
    const buried = claim('dark')
    claim('light')
    mockSetStatusBarText.mockClear()

    buried.stop()

    expect(mockSetStatusBarText).toHaveBeenCalledExactlyOnceWith('light')
  })

  test('releasing the last claim sets nothing', () => {
    const only = claim('light')
    mockSetStatusBarText.mockClear()

    only.stop()

    expect(mockSetStatusBarText).not.toHaveBeenCalled()
  })
})
