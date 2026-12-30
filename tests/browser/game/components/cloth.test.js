import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser'
import { Cloth } from '@tests/support/game/components/cloth/cloth'

let cloth

afterEach(() => cloth.unmount())

describe('cloth', () => {
  test.each([
    [390, 844, 1027],
    [1440, 900, 1832]
  ])('on a %i by %i screen, draws the pattern at its full width', async (width, height, full) => {
    await page.viewport(width, height)
    cloth = Cloth.mount({ props: { width, height }, attachTo: document.body })

    expect(cloth.pattern.element.getBoundingClientRect().width).toBe(full)
  })
})
