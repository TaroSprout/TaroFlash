import { describe, test, expect } from 'vite-plus/test'
import { SplashCopy } from '@tests/support/views/welcome/sections/hero/hero'

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SplashCopy', () => {
  test('renders the copy container', () => {
    const copy = SplashCopy.mount({ shallow: true })
    expect(copy.copy.exists()).toBe(true)
  })

  test('renders the hero heading with brand name', () => {
    const copy = SplashCopy.mount({ shallow: true })
    // welcome-view.hero.heading resolves to 'TaroFlash' (or similar brand copy)
    const h1 = copy.heading
    expect(h1.exists()).toBe(true)
    expect(h1.text().length).toBeGreaterThan(0)
  })

  test('renders the subheading paragraph', () => {
    const copy = SplashCopy.mount({ shallow: true })
    const p = copy.subheading
    expect(p.exists()).toBe(true)
    expect(p.text().length).toBeGreaterThan(0)
  })
})
