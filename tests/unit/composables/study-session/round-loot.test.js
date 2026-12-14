import { describe, test, expect } from 'vite-plus/test'
import { POWER_UPS } from '@shared/powerups'
import { LOOT_DROPS, roundLoot } from '@/composables/study-session/round-loot'
import { testRound } from '@tests/fixtures/study-session'

const CLEARED = { points: 5, fortune: 1 }

const FAILED = { points: 0, fortune: 1 }

const PLAYED_OUT = { played_out: true }

const KEYS = POWER_UPS.map(({ item }) => item.key)

describe('roundLoot', () => {
  test('drops nothing for a failed round', () => {
    const round = testRound({ score: FAILED, target: 1, boss: true })

    expect(roundLoot('s1', round, PLAYED_OUT)).toEqual([])
  })

  test('drops one power-up for a clean sweep that missed the target', () => {
    const round = testRound({ score: FAILED, target: 1, answers: [{ card_id: 1, passed: true }] })

    expect(roundLoot('s1', round, PLAYED_OUT)).toHaveLength(LOOT_DROPS.round)
  })

  test('drops nothing for a stopped round with every answer passed', () => {
    const round = testRound({ score: FAILED, target: 1, answers: [{ card_id: 1, passed: true }] })

    expect(roundLoot('s1', round, { played_out: false })).toEqual([])
  })

  test('drops one power-up for a cleared round', () => {
    const round = testRound({ score: CLEARED, target: 1 })
    const loot = roundLoot('s1', round, PLAYED_OUT)

    expect(loot).toHaveLength(LOOT_DROPS.round)
    expect(KEYS).toContain(loot[0])
  })

  test('drops two power-ups for a cleared boss round', () => {
    const round = testRound({ score: CLEARED, target: 1, boss: true })
    const loot = roundLoot('s1', round, PLAYED_OUT)

    expect(loot).toHaveLength(LOOT_DROPS.boss)
    expect(loot.every((key) => KEYS.includes(key))).toBe(true)
  })

  test('rolls the same drops for the same session', () => {
    const round = testRound({ score: CLEARED, target: 1, boss: true })

    expect(roundLoot('s1', round, PLAYED_OUT)).toEqual(roundLoot('s1', { ...round }, PLAYED_OUT))
  })

  test.each([
    ['s1', ['hot_hand', 'grit']],
    ['s2', ['beginners_luck', 'hot_hand']],
    ['s7', ['long_shot', 'steady_hand']]
  ])('keeps the boss drops for session %s', (session_id, drops) => {
    const round = testRound({ score: CLEARED, target: 1, boss: true })

    expect(roundLoot(session_id, round, PLAYED_OUT)).toEqual(drops)
  })

  test('spreads drops across every power-up over many sessions', () => {
    const round = testRound({ score: CLEARED, target: 1 })
    const dropped = Array.from(
      { length: 500 },
      (_, i) => roundLoot(`session-${i}`, round, PLAYED_OUT)[0]
    )

    expect(new Set(dropped)).toEqual(new Set(KEYS))
  })

  test('keeps the first drop the same whether or not the round is a boss', () => {
    const round = testRound({ score: CLEARED, target: 1 })
    const boss = testRound({ score: CLEARED, target: 1, boss: true })

    expect(roundLoot('s7', boss, PLAYED_OUT)[0]).toBe(roundLoot('s7', round, PLAYED_OUT)[0])
  })
})
