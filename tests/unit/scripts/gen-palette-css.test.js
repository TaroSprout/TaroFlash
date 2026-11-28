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

  test.each(PALETTE_NAMES)(
    'the %s blocks carry its reward-card colours in both modes',
    (palette) => {
      const blocks = content
        .split('\n\n')
        .filter((block) => block.includes(`[data-palette='${palette}']`))

      expect(blocks).toHaveLength(2)
      for (const block of blocks) {
        expect(block).toMatch(/--reward-plain-paper: #[0-9a-f]{6};/)
        expect(block).toMatch(/--reward-plain-pattern-opacity: [\d.]+;/)
        expect(block).toMatch(/--reward-foil-wash-5: #[0-9a-f]{6};/)
        expect(block).toMatch(/--reward-foil-flame-on-dark: #[0-9a-f]{6};/)
        expect(block).toMatch(/--reward-foil-pattern-fill: #[0-9a-f]{6};/)
      }
    }
  )

  test('the dark teal block carries the dark reward-card rendition', () => {
    const dark = content
      .split('\n\n')
      .find((block) => block.startsWith("[data-mode='dark'] [data-palette='teal']"))

    expect(dark).toContain('--reward-plain-paper: #bdcdcb;')
    expect(dark).toContain('--reward-foil-base: #6bc4b1;')
  })
})
