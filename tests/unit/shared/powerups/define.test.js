import { describe, test, expect } from 'vite-plus/test'
import { addFortune, definePowerUp, spendFortune } from '@shared/powerups'

describe('definePowerUp', () => {
  test('returns the power-up it was given', () => {
    const powerUp = {
      item: { key: 'new_card', max: 10 },
      play: 'slotted',
      fires: () => true,
      fortune: 0.1
    }

    expect(definePowerUp(powerUp)).toBe(powerUp)
  })

  test('returns a hand power-up it was given', () => {
    const powerUp = {
      item: { key: 'reshuffle', max: 10 },
      play: 'hand',
      cost: { fortune: 0.2, charges: 1 }
    }

    expect(definePowerUp(powerUp)).toBe(powerUp)
  })
})

describe('addFortune', () => {
  test('snaps three tenths onto 1 to exactly 1.3', () => {
    expect(addFortune(addFortune(addFortune(1, 0.1), 0.1), 0.1)).toBe(1.3)
  })

  test('snaps 0.1 + 0.2 to exactly 0.3', () => {
    expect(addFortune(0.1, 0.2)).toBe(0.3)
  })

  test('ten tenths onto 1 is exactly 2', () => {
    const fortune = Array.from({ length: 10 }).reduce((total) => addFortune(total, 0.1), 1)

    expect(fortune).toBe(2)
  })
})

describe('spendFortune', () => {
  test('refuses at 1.0', () => {
    expect(spendFortune(1, 0.2)).toBeNull()
  })

  test('refuses at 1.1 rather than discounting', () => {
    expect(spendFortune(1.1, 0.2)).toBeNull()
  })

  test('spends 1.2 down to exactly 1', () => {
    expect(spendFortune(1.2, 0.2)).toBe(1)
  })

  test('spends 1.3 down to exactly 1.1', () => {
    expect(spendFortune(1.3, 0.2)).toBe(1.1)
  })

  test('spends a Fortune built from tenths without losing it to float error', () => {
    const fortune = addFortune(addFortune(1, 0.1), 0.1)

    expect(1 + 0.1 + 0.1 - 0.2).not.toBe(1)
    expect(spendFortune(fortune, 0.2)).toBe(1)
    expect(spendFortune(1 + 0.1 + 0.1, 0.2)).toBe(1)
  })
})
