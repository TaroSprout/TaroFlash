import { describe, test, expect, vi, beforeAll } from 'vite-plus/test'

vi.mock('node:url', async (importOriginal) => {
  const actual = await importOriginal()
  const fileURLToPathMock = vi.fn(() => '/tmp/palettes.gen.css')
  return {
    ...actual,
    fileURLToPath: fileURLToPathMock,
    default: { ...actual.default, fileURLToPath: fileURLToPathMock }
  }
})

const PALETTE_NAMES = ['blue', 'red', 'green', 'teal', 'yellow', 'purple', 'pink', 'orange']

let content

describe('gen-palette-css', () => {
  beforeAll(async () => {
    const { render } = await import('../../../scripts/gen-palette-css.ts')

    content = render()
  })

  test('emits --color-accent-text for all eight palettes in both renditions', () => {
    const matches = content.match(/--color-accent-text: var\(--color-[\w-]+\);/g) ?? []

    expect(matches).toHaveLength(PALETTE_NAMES.length * 2)
  })

  test('every palette block pairs its accent-text declaration with the accent declaration', () => {
    const blocks = content.split('\n\n').filter((b) => b.includes('--color-accent:'))

    expect(blocks.length).toBeGreaterThan(0)
    for (const block of blocks) {
      expect(block).toContain('--color-accent-text: var(--color-')
    }
  })
})
