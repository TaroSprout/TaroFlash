import { join } from 'node:path'
import { Linter } from 'eslint'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/utils.js'

const linter = new Linter({ configType: 'flat' })

const config = [
  {
    files: ['**/*.{js,jsx,mjs,ts,cts}'],
    plugins: { utils: plugin },
    rules: { 'utils/no-reactive-state': 'error' },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
  }
]

function lint(source, path = 'src/utils/thing.js') {
  return linter
    .verify(source, config, { filename: join(process.cwd(), path) })
    .map((m) => m.message)
}

const rule = plugin.rules['no-reactive-state']

function literal(value) {
  return { type: 'Literal', value }
}

function reports(node, filename = join(process.cwd(), 'src/utils/thing.ts')) {
  const found = []
  const handlers = rule.create({ filename, report: (r) => found.push(r.message) })
  handlers[node.type](node)
  return found
}

describe('utils/no-reactive-state', () => {
  test('flags a value import from vue', () => {
    const messages = lint(`import { ref } from 'vue'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain("imports only types from 'vue'")
  })

  test('flags a value import from pinia', () => {
    const messages = lint(`import { defineStore } from 'pinia'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain("imports only types from 'pinia'")
  })

  test('flags a side-effect import', () => {
    expect(lint(`import 'vue'`)).toHaveLength(1)
  })

  test('flags a dynamic import', () => {
    const messages = lint(`const m = import('vue')`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain("imports only types from 'vue'")
  })

  test.each(['vue', 'pinia'])('flags a backtick dynamic import of %s', (name) => {
    const messages = lint('const m = import(`' + name + '`)')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(`imports only types from '${name}'`)
  })

  test('passes a backtick dynamic import of another package', () => {
    expect(lint('const m = import(`gsap`)')).toEqual([])
  })

  test('passes a backtick dynamic import with a substitution', () => {
    expect(lint('const name = "vue"; const m = import(`${name}`)')).toEqual([])
  })

  test('flags a named re-export', () => {
    expect(lint(`export { ref } from 'vue'`)).toHaveLength(1)
  })

  test('flags a star re-export', () => {
    expect(lint(`export * from 'pinia'`)).toHaveLength(1)
  })

  test('passes a type-only import', () => {
    expect(
      reports({
        type: 'ImportDeclaration',
        importKind: 'type',
        source: literal('vue'),
        specifiers: [{}]
      })
    ).toEqual([])
  })

  test('passes an import whose specifiers are all inline type', () => {
    expect(
      reports({
        type: 'ImportDeclaration',
        importKind: 'value',
        source: literal('vue'),
        specifiers: [{ importKind: 'type' }, { importKind: 'type' }]
      })
    ).toEqual([])
  })

  test('flags an import mixing a value and an inline type specifier', () => {
    expect(
      reports({
        type: 'ImportDeclaration',
        importKind: 'value',
        source: literal('vue'),
        specifiers: [{ importKind: 'type' }, { importKind: 'value' }]
      })
    ).toHaveLength(1)
  })

  test('passes a type-only re-export', () => {
    expect(
      reports({
        type: 'ExportNamedDeclaration',
        exportKind: 'type',
        source: literal('vue'),
        specifiers: [{ exportKind: 'value' }]
      })
    ).toEqual([])
  })

  test('passes imports from other packages', () => {
    expect(lint(`import { x } from 'lodash'\nexport * from './local'`)).toEqual([])
  })

  test('words the message for shared/ files around Vue and Pinia state', () => {
    const messages = lint(`import { ref } from 'vue'`, 'shared/rewards/thing.ts')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('shared/ runs in both the app and Deno edge functions')
    expect(messages[0]).toContain("imports only types from 'vue'")
    expect(messages[0]).not.toContain('src/utils/ holds no reactive state')
  })

  test('keeps the src/utils message outside shared/', () => {
    const [message] = lint(`import { ref } from 'vue'`)
    expect(message).toContain('src/utils/ holds no reactive state or lifecycle')
  })

  test.each(['src/utils/thing.test.js', 'src/utils/thing.spec.ts'])(
    'skips the test file %s',
    (path) => {
      expect(lint(`import { ref } from 'vue'`, path)).toEqual([])
    }
  )
})
