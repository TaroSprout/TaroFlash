import { join } from 'node:path'
import { Linter } from 'eslint'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/chokepoint.js'

const linter = new Linter({ configType: 'flat' })

const config = [
  {
    files: ['**/*.{js,ts}'],
    plugins: { chokepoint: plugin },
    rules: { 'chokepoint/only-in-measurers': 'error', 'chokepoint/no-testid-selector': 'error' },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
  }
]

function lint(source, path = 'src/components/card.js') {
  return linter
    .verify(source, config, { filename: join(process.cwd(), path) })
    .map((m) => m.message)
}

describe('chokepoint/only-in-measurers', () => {
  test.each([
    'getBoundingClientRect',
    'getClientRects',
    'innerWidth',
    'innerHeight',
    'outerWidth',
    'outerHeight',
    'matchMedia'
  ])('flags .%s read on any object', (member) => {
    const messages = lint(`const x = thing.${member}`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(member)
  })

  test('flags a call to getBoundingClientRect', () => {
    expect(lint(`el.getBoundingClientRect()`)).toHaveLength(1)
  })

  test('flags a string-literal computed member', () => {
    expect(lint(`el['getBoundingClientRect']()`)).toHaveLength(1)
  })

  test('ignores a non-string computed member', () => {
    expect(lint(`el[key]()`)).toEqual([])
  })

  test('flags a bare matchMedia call', () => {
    const messages = lint(`matchMedia('(min-width: 1px)')`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('matchMedia')
  })

  test('flags window.matchMedia once, as a member', () => {
    expect(lint(`window.matchMedia('(min-width: 1px)')`)).toHaveLength(1)
  })

  test.each(['ResizeObserver', 'IntersectionObserver'])('flags new %s', (name) => {
    const messages = lint(`new ${name}(() => {})`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(`new ${name}`)
  })

  test('ignores other constructors and unrelated members', () => {
    expect(lint(`new MutationObserver(() => {})\nel.scrollTop`)).toEqual([])
  })

  test.each([
    'src/layout-context/measurers/width.ts',
    'src/layout-context/measure-scheduler.ts',
    'src/platform/viewport.ts',
    'src/components/card.test.ts',
    'src/components/card.spec.js'
  ])('exempts %s', (path) => {
    expect(lint(`el.getBoundingClientRect()\nnew ResizeObserver(() => {})`, path)).toEqual([])
  })

  test('does not exempt a sibling file in layout-context', () => {
    expect(lint(`el.getBoundingClientRect()`, 'src/layout-context/other.ts')).toHaveLength(1)
  })
})

describe('chokepoint/no-testid-selector', () => {
  test.each(['querySelector', 'querySelectorAll', 'closest', 'matches'])(
    'flags %s with a data-testid string',
    (method) => {
      const messages = lint(`el.${method}('[data-testid="x"]')`)
      expect(messages).toHaveLength(1)
      expect(messages[0]).toContain(method)
    }
  )

  test('flags a template literal containing data-testid', () => {
    expect(lint('el.querySelector(`[data-testid="${id}"]`)')).toHaveLength(1)
  })

  test('ignores a selector without data-testid', () => {
    expect(lint(`el.querySelector('.card')`)).toEqual([])
  })

  test('ignores a non-selector method carrying data-testid', () => {
    expect(lint(`el.getAttribute('data-testid')`)).toEqual([])
  })

  test('ignores a bare function call named querySelector', () => {
    expect(lint(`querySelector('[data-testid="x"]')`)).toEqual([])
  })

  test('ignores a dynamic selector argument', () => {
    expect(lint(`el.querySelector(selector)`)).toEqual([])
  })

  test('skips test files', () => {
    expect(lint(`el.querySelector('[data-testid="x"]')`, 'src/components/card.test.ts')).toEqual([])
  })
})
