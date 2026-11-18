import { describe, test, expect } from 'vite-plus/test'
import { popoverSide } from '@/composables/dock/popover-side'

describe('popoverSide', () => {
  test('a bottom dock opens its popover above', () => {
    expect(popoverSide('bottom-dock')).toBe('above')
  })

  test('a side dock opens its popover to the left', () => {
    expect(popoverSide('side-dock')).toBe('left')
  })

  test('desktop has no dock side', () => {
    expect(popoverSide('desktop')).toBe('none')
  })

  test('an unanswered layout has no dock side', () => {
    expect(popoverSide(undefined)).toBe('none')
  })
})
