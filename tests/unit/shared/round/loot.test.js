import { describe, test, expect } from 'vite-plus/test'
import { POWER_UPS } from '@shared/powerups'
import { LOOT_DROPS, roundLoot } from '@shared/round'
import { testRound } from '@tests/fixtures/study-session'

const CLEARED = { points: 5, fortune: 1 }

const FAILED = { points: 0, fortune: 1 }

const KEYS = POWER_UPS.map(({ item }) => item.key)

describe('roundLoot', () => {
  test('drops nothing for a failed round', () => {
    const round = testRound({ score: FAILED, target: 1, boss: true })

    expect(roundLoot('s1', round)).toEqual([])
  })

  test('drops one power-up for a cleared round', () => {
    const round = testRound({ score: CLEARED, target: 1 })
    const loot = roundLoot('s1', round)

    expect(loot).toHaveLength(LOOT_DROPS.round)
    expect(KEYS).toContain(loot[0])
  })

  test('drops two power-ups for a cleared boss round', () => {
    const round = testRound({ score: CLEARED, target: 1, boss: true })
    const loot = roundLoot('s1', round)

    expect(loot).toHaveLength(LOOT_DROPS.boss)
    expect(loot.every((key) => KEYS.includes(key))).toBe(true)
  })

  test('rolls the same drops for the same session', () => {
    const round = testRound({ score: CLEARED, target: 1, boss: true })

    expect(roundLoot('s1', round)).toEqual(roundLoot('s1', { ...round }))
  })

  test('spreads drops across every power-up over many sessions', () => {
    const round = testRound({ score: CLEARED, target: 1 })
    const dropped = Array.from({ length: 500 }, (_, i) => roundLoot(`session-${i}`, round)[0])

    expect(new Set(dropped)).toEqual(new Set(KEYS))
  })

  test('keeps the first drop the same whether or not the round is a boss', () => {
    const round = testRound({ score: CLEARED, target: 1 })
    const boss = testRound({ score: CLEARED, target: 1, boss: true })

    expect(roundLoot('s7', boss)[0]).toBe(roundLoot('s7', round)[0])
  })
})
