import { describe, test, expect } from 'vite-plus/test'
import { addFortune, definePowerUp } from '@shared/powerups'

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
