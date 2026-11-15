import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, test, expect, vi, beforeAll } from 'vite-plus/test'
import { COLUMN_TOKENS, columnOf, variantOf } from '@/utils/width-lines'

vi.mock('node:url', async (importOriginal) => {
  const actual = await importOriginal()
  const fileURLToPathMock = vi.fn(() => '/tmp/column-tokens.gen.css')
  return {
    ...actual,
    fileURLToPath: fileURLToPathMock,
    default: { ...actual.default, fileURLToPath: fileURLToPathMock }
  }
})

const COMMITTED_PATH = resolve(process.cwd(), 'src/styles/column-tokens.gen.css')

let css

describe('gen-column-tokens-css', () => {
  beforeAll(async () => {
    const { render } = await import('../../../scripts/gen-column-tokens-css.ts')

    css = render()
  })

  test('committed column-tokens.gen.css matches what the generator produces from the token table', () => {
    expect(css).toBe(readFileSync(COMMITTED_PATH, 'utf-8'))
  })

  test('emits a min and a max container variant per token against its own column', () => {
    for (const [token, px] of Object.entries(COLUMN_TOKENS)) {
      const name = variantOf(token)
      const column = columnOf(token)

      expect(css).toContain(
        `@custom-variant ${name} {\n  @container ${column} (width >= ${px}px) {\n    @slot;\n  }\n}`
      )
      expect(css).toContain(
        `@custom-variant max-${name} {\n  @container ${column} (width < ${px}px) {\n    @slot;\n  }\n}`
      )
    }
  })

  test('carries the generated-file header', () => {
    expect(css).toMatch(/^\/\* GENERATED FILE — DO NOT EDIT\./)
  })
})
