import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { COLUMN_TOKENS, columnOf, variantOf } from '@/utils/width-lines'

const { target } = vi.hoisted(() => ({ target: { path: '' } }))

vi.mock('node:url', async (importOriginal) => {
  const actual = await importOriginal()
  const fileURLToPathMock = vi.fn(() => target.path)
  return {
    ...actual,
    fileURLToPath: fileURLToPathMock,
    default: { ...actual.default, fileURLToPath: fileURLToPathMock }
  }
})

const COMMITTED_PATH = resolve(process.cwd(), 'src/styles/column-tokens.gen.css')

let dir

async function runGenerator() {
  vi.resetModules()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  await import('../../../scripts/gen-column-tokens-css.ts')
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'column-tokens-'))
  target.path = join(dir, 'column-tokens.gen.css')
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

describe('gen-column-tokens-css', () => {
  test('committed column-tokens.gen.css matches what the generator produces from the token table', async () => {
    await runGenerator()

    expect(readFileSync(target.path, 'utf-8')).toBe(readFileSync(COMMITTED_PATH, 'utf-8'))
  })

  test('a stale file is detected: a hand-edited copy differs from the generator output', async () => {
    const stale = readFileSync(COMMITTED_PATH, 'utf-8').replace('440px', '441px')
    writeFileSync(target.path, stale)

    await runGenerator()

    const regenerated = readFileSync(target.path, 'utf-8')
    expect(regenerated).not.toBe(stale)
    expect(regenerated).toBe(readFileSync(COMMITTED_PATH, 'utf-8'))
  })

  test('a file missing its tokens is rewritten with every token restored', async () => {
    writeFileSync(target.path, '@theme {\n}\n')

    await runGenerator()

    const regenerated = readFileSync(target.path, 'utf-8')
    for (const [token, px] of Object.entries(COLUMN_TOKENS)) {
      expect(regenerated).toContain(`${token}: ${px}px;`)
    }
  })

  test('emits a min and a max container variant per token against its own column', async () => {
    await runGenerator()
    const css = readFileSync(target.path, 'utf-8')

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

  test('carries the generated-file header', async () => {
    await runGenerator()

    expect(readFileSync(target.path, 'utf-8')).toMatch(/^\/\* GENERATED FILE — DO NOT EDIT\./)
  })
})
