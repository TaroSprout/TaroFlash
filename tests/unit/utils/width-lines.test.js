import { describe, test, expect } from 'vite-plus/test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { WIDTH_LINES, COLUMN_TOKENS, columnOf, variantOf } from '@/utils/width-lines'

const SRC = resolve(process.cwd(), 'src')
const HOME = 'src/utils/width-lines.ts'
const LINES = '(?:599|600|1279|1280)'
const COMPARATOR = '(?:<=|>=|<|>|===|==|!==|!=)'
const WIDTH_LINE_PATTERNS = [
  new RegExp(`(?:min|max)-width\\s*:\\s*${LINES}(?:px)?\\b`),
  new RegExp(`(?:min|max)-\\[${LINES}px\\]`),
  new RegExp(`@(?:media|container)[^\\n{]*\\b${LINES}(?:px)?\\b`),
  new RegExp(`matchMedia\\([^)]*\\b${LINES}\\b`),
  new RegExp(`\\b\\w*[wW]idth\\b\\s*${COMPARATOR}\\s*${LINES}\\b`),
  new RegExp(`\\b${LINES}\\s*${COMPARATOR}\\s*\\w*[wW]idth\\b`)
]

function isWidthLineLiteral(line) {
  return WIDTH_LINE_PATTERNS.some((pattern) => pattern.test(line))
}

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(ts|vue|css)$/.test(name) ? [path] : []
  })
}

describe('width-line literals', () => {
  test('width-lines.ts holds the two lines', () => {
    expect(WIDTH_LINES).toEqual({ side_dock: 600, desktop: 1280 })
  })

  test.each([
    '@media (min-width: 600px) {',
    '@media (max-width: 1279px) {',
    '@container (min-width: 1280px)',
    "window.matchMedia('(min-width: 600px)')",
    'class="min-[600px]:flex"',
    'if (window.innerWidth >= 1280) return',
    'if (width < 600) return',
    'if (1280 <= app_width) return'
  ])('the scan flags %s', (line) => {
    expect(isWidthLineLiteral(line)).toBe(true)
  })

  test.each([
    'perspective: 600px;',
    "accent: 'red-600'",
    'const WINDOW_SEC = 600',
    'const POPUP_HEIGHT = 600',
    'min-width: 0;'
  ])('the scan ignores %s', (line) => {
    expect(isWidthLineLiteral(line)).toBe(false)
  })

  test('no width query or comparison outside width-lines.ts uses 600 or 1280', () => {
    const offenders = sourceFiles(SRC).flatMap((file) => {
      const path = relative(process.cwd(), file)
      if (path === HOME) return []
      return readFileSync(file, 'utf-8')
        .split('\n')
        .flatMap((line, index) =>
          isWidthLineLiteral(line) ? [`${path}:${index + 1}: ${line.trim()}`] : []
        )
    })

    expect(offenders).toEqual([])
  })
})

describe('column tokens', () => {
  test('every token is named --column-<column>-<step> with a positive pixel width', () => {
    for (const [token, px] of Object.entries(COLUMN_TOKENS)) {
      expect(token).toMatch(/^--column-(content|dialog|window|reader)-[a-z0-9]+$/)
      expect(px).toBeGreaterThan(0)
    }
  })

  test('content steps ascend with their name', () => {
    const order = ['2xs', 'xs', 'sm', 'msm', 'md', 'mlg', 'lg', 'mxl', 'xl']
    const widths = order.map((step) => COLUMN_TOKENS[`--column-content-${step}`])
    expect(widths).toEqual([...widths].sort((a, b) => a - b))
    expect(new Set(widths).size).toBe(widths.length)
  })

  test('reader steps mirror the content steps of the same name', () => {
    expect(COLUMN_TOKENS['--column-reader-sm']).toBe(COLUMN_TOKENS['--column-content-sm'])
    expect(COLUMN_TOKENS['--column-reader-md']).toBe(COLUMN_TOKENS['--column-content-md'])
    expect(COLUMN_TOKENS['--column-reader-lg']).toBe(COLUMN_TOKENS['--column-content-lg'])
  })

  test('the token table is frozen', () => {
    expect(Object.isFrozen(COLUMN_TOKENS)).toBe(true)
  })

  test.each([
    ['--column-content-md', 'content', 'content-md'],
    ['--column-dialog-sm', 'dialog', 'dialog-sm'],
    ['--column-window-msm', 'window', 'window-msm'],
    ['--column-reader-lg', 'reader', 'reader-lg']
  ])('%s belongs to the %s column and the %s variant', (token, column, variant) => {
    expect(columnOf(token)).toBe(column)
    expect(variantOf(token)).toBe(variant)
  })
})
