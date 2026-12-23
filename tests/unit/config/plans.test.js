import { describe, test, expect } from 'vite-plus/test'
import { PLANS } from '@/config/plans'

describe('PLANS', () => {
  // ── Display names ──────────────────────────────────────────────────────────

  test('PLANS.free has a displayName', () => {
    expect(PLANS.free.displayName).toBeTruthy()
  })

  test('PLANS.paid has a displayName', () => {
    expect(PLANS.paid.displayName).toBeTruthy()
  })

  // ── Pricing ────────────────────────────────────────────────────────────────

  test('PLANS.free has null monthlyPriceUsd (free plan)', () => {
    expect(PLANS.free.monthlyPriceUsd).toBeNull()
  })

  test('PLANS.paid has a numeric monthlyPriceUsd', () => {
    expect(typeof PLANS.paid.monthlyPriceUsd).toBe('number')
    expect(PLANS.paid.monthlyPriceUsd).toBeGreaterThan(0)
  })

  // ── Features ───────────────────────────────────────────────────────────────

  test('PLANS.free has a non-empty features array', () => {
    expect(Array.isArray(PLANS.free.features)).toBe(true)
    expect(PLANS.free.features.length).toBeGreaterThan(0)
  })

  test('PLANS.paid has a non-empty features array', () => {
    expect(Array.isArray(PLANS.paid.features)).toBe(true)
    expect(PLANS.paid.features.length).toBeGreaterThan(0)
  })

  test('every feature has a key string', () => {
    for (const plan of Object.values(PLANS)) {
      for (const feature of plan.features) {
        expect(typeof feature.key).toBe('string')
      }
    }
  })

  // ── upgradeHighlight filter ───────────────────────────────────

  test('upgradeHighlight features are exactly card-images and review-history', () => {
    const highlighted = PLANS.paid.features.filter((f) => f.upgradeHighlight)
    expect(highlighted.map((f) => f.key)).toEqual(['card-images', 'review-history'])
  })

  test('no plan lists a deck or card limit', () => {
    const keys = Object.values(PLANS).flatMap((plan) => plan.features.map((f) => f.key))
    for (const removed of ['decks', 'cards', 'no-deck-limit', 'no-card-limit']) {
      expect(keys).not.toContain(removed)
    }
  })

  test('deck-images is NOT in the upgradeHighlight set', () => {
    const highlighted = PLANS.paid.features.filter((f) => f.upgradeHighlight)
    const keys = highlighted.map((f) => f.key)
    expect(keys).not.toContain('deck-images')
  })

  test('cancel-anytime is NOT in the upgradeHighlight set', () => {
    const highlighted = PLANS.paid.features.filter((f) => f.upgradeHighlight)
    const keys = highlighted.map((f) => f.key)
    expect(keys).not.toContain('cancel-anytime')
  })
})
