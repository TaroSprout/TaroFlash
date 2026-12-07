import { join } from 'node:path'
import { Linter } from 'eslint'
import tsParser from '@typescript-eslint/parser'
import { describe, expect, test } from 'vite-plus/test'
import plugin, { isEntryFile, moduleOf } from '../../../../scripts/lint-rules/modules.js'

const linter = new Linter({ configType: 'flat' })

const config = [
  {
    files: ['**/*.{js,ts}'],
    plugins: { modules: plugin },
    rules: { 'modules/public-entry': 'error' },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
  }
]

function lint(source, path = 'src/views/home/x.js') {
  return linter
    .verify(source, config, { filename: join(process.cwd(), path) })
    .map((m) => m.message)
}

describe('moduleOf', () => {
  test.each([
    ['src/composables/deck/foo.ts', 'src/composables/deck'],
    ['src/api/decks/mutations/upsert.ts', 'src/api/decks'],
    ['src/views/deck-settings/index.vue', 'src/views/deck-settings'],
    ['src/components/ui-kit/button/index.vue', 'src/components/ui-kit/button'],
    ['src/components/layout-kit/paged-window/x.vue', 'src/components/layout-kit/paged-window'],
    ['src/overlay/stack.ts', 'src/overlay'],
    ['src/layout-context/measurers/native.ts', 'src/layout-context'],
    ['src/stores/session/store.ts', 'src/stores/session']
  ])('%s belongs to %s', (path, root) => {
    expect(moduleOf(path)).toBe(root)
  })

  test.each([
    'src/utils/x/y.ts',
    'src/assets/img/a.svg',
    'src/composables/loose.ts',
    'src/stores/member.ts',
    'src/components/ui-kit/loose.vue',
    'tests/x.js'
  ])('%s belongs to no module', (path) => {
    expect(moduleOf(path)).toBeNull()
  })
})

describe('isEntryFile', () => {
  test.each(['index', 'index.ts', 'index.js', 'index.vue'])('%s is an entry', (name) => {
    expect(isEntryFile(name)).toBe(true)
  })

  test.each(['indexes.ts', 'foo.ts', 'index.css'])('%s is not an entry', (name) => {
    expect(isEntryFile(name)).toBe(false)
  })
})

describe('modules/public-entry', () => {
  test('reports an import of a pattern-derived module internal', () => {
    const messages = lint(`import a from '@/composables/deck/foo'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('reaches inside src/composables/deck')
    expect(messages[0]).toContain('@/composables/deck')
  })

  test.each(['@/composables/deck', '@/composables/deck/index', '@/composables/deck/index.ts'])(
    'allows %s',
    (specifier) => {
      expect(lint(`import a from '${specifier}'`)).toEqual([])
    }
  )

  test('allows index.vue as the module entry', () => {
    expect(lint(`import a from '@/views/deck-settings/index.vue'`)).toEqual([])
  })

  test('allows the bare module folder', () => {
    expect(lint(`import a from '@/views/deck-settings'`)).toEqual([])
  })

  test('reports a nested internal path', () => {
    expect(lint(`import a from '@/api/decks/mutations/upsert'`)).toHaveLength(1)
  })

  test('reports an internal of a kit component folder', () => {
    const messages = lint(`import a from '@/components/ui-kit/button/inner.vue'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('reaches inside src/components/ui-kit/button')
  })

  test('allows the entry of a kit component folder', () => {
    expect(lint(`import a from '@/components/ui-kit/button'`)).toEqual([])
    expect(lint(`import a from '@/components/ui-kit/button/index.vue'`)).toEqual([])
  })

  test('allows a deep import of a folder outside any module', () => {
    expect(lint(`import a from '@/utils/x/y'`)).toEqual([])
  })

  test('reports an internal of a root-level module', () => {
    const messages = lint(`import a from '@/overlay/stack'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('reaches inside src/overlay')
    expect(messages[0]).toContain('@/overlay')
  })

  test('reports an internal of the dock composable module', () => {
    const messages = lint(`import a from '@/composables/dock/declarations'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('reaches inside src/composables/dock')
    expect(messages[0]).toContain('@/composables/dock')
  })

  test.each(['@/composables/dock', '@/composables/dock/index', '@/composables/dock/index.ts'])(
    'allows %s',
    (specifier) => {
      expect(lint(`import a from '${specifier}'`)).toEqual([])
    }
  )

  test('allows an import of a sibling inside the dock composable module', () => {
    expect(
      lint(`import a from '@/composables/dock/declarations'`, 'src/composables/dock/other.ts')
    ).toEqual([])
  })

  test('allows an import inside the same module', () => {
    expect(
      lint(`import a from '@/composables/deck/internal'`, 'src/composables/deck/other.js')
    ).toEqual([])
  })

  test('allows a relative import inside the same module', () => {
    expect(lint(`import a from './internal'`, 'src/composables/deck/other.js')).toEqual([])
  })

  test('allows a sibling import inside the same kit folder', () => {
    expect(lint(`import a from './inner.vue'`, 'src/components/ui-kit/button/index.js')).toEqual([])
  })

  test('reports a sibling kit component folder import', () => {
    expect(
      lint(`import a from '../input/inner.vue'`, 'src/components/ui-kit/button/index.js')
    ).toHaveLength(1)
  })

  test('reports a relative import reaching into a module', () => {
    expect(lint(`import a from '../../composables/deck/internal'`)).toHaveLength(1)
  })

  test('allows a relative import of the index', () => {
    expect(lint(`import a from '../../composables/deck/index'`)).toEqual([])
  })

  test('reports an internal of a stores module', () => {
    const messages = lint(`import a from '@/stores/session/store'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('reaches inside src/stores/session')
    expect(messages[0]).toContain('@/stores/session')
  })

  test.each(['@/stores/session', '@/stores/session/index', '@/stores/session/index.ts'])(
    'allows %s',
    (specifier) => {
      expect(lint(`import a from '${specifier}'`)).toEqual([])
    }
  )

  test('allows a flat store file outside any module', () => {
    expect(lint(`import a from '@/stores/member'`)).toEqual([])
  })

  test('ignores a path outside any module', () => {
    expect(lint(`import a from '@/stores/internal'`)).toEqual([])
  })

  test('ignores a package import', () => {
    expect(lint(`import a from 'composables/deck/internal'`)).toEqual([])
  })

  test('allows a dynamic import', () => {
    expect(lint(`const m = import('@/composables/deck/internal')`)).toEqual([])
  })

  test('reports a named re-export', () => {
    expect(lint(`export { a } from '@/composables/deck/internal'`)).toHaveLength(1)
  })

  test('reports a star re-export', () => {
    expect(lint(`export * from '@/composables/deck/internal'`)).toHaveLength(1)
  })

  test('ignores a local export without a source', () => {
    expect(lint(`const a = 1\nexport { a }`)).toEqual([])
  })

  test('skips files outside src', () => {
    expect(lint(`import a from '@/composables/deck/internal'`, 'tests/x.js')).toEqual([])
  })
})

describe('modules/max-exports', () => {
  const exportsLinter = new Linter({ configType: 'flat' })
  const exportsConfig = [
    {
      files: ['**/*.ts'],
      plugins: { modules: plugin },
      rules: { 'modules/max-exports': 'error' },
      languageOptions: { parser: tsParser, ecmaVersion: 'latest', sourceType: 'module' }
    }
  ]

  function lintExports(source) {
    return exportsLinter.verify(source, exportsConfig, {
      filename: join(process.cwd(), 'src/utils/x.ts')
    })
  }

  function consts(count, prefix = 'a') {
    return Array.from({ length: count }, (_, i) => `export const ${prefix}${i} = ${i}`).join('\n')
  }

  test('allows ten exported values', () => {
    expect(lintExports(consts(10))).toEqual([])
  })

  test('reports each exported value past ten', () => {
    expect(lintExports(consts(12))).toHaveLength(2)
  })

  test('counts declarators, functions, specifiers and the default export', () => {
    const source = `${consts(7)}
export const x = 1, y = 2
function f() {}
export { f }
export default {}`
    expect(lintExports(source)).toHaveLength(1)
  })

  test('counts each name bound by an exported destructuring', () => {
    const source = `${consts(8)}
export const { a, b: [c, ...d] } = values`
    expect(lintExports(source)).toHaveLength(1)
  })

  test('ignores an imported binding exported without a source', () => {
    const source = `import { key } from './key'
${consts(10)}
export { key }`
    expect(lintExports(source)).toEqual([])
  })

  test('ignores types and re-exports', () => {
    const source = `${consts(10)}
export type T = string
export interface I {}
export type { T as U }
export { z } from './z'
export * from './w'`
    expect(lintExports(source)).toEqual([])
  })
})
