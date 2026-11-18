import { join } from 'node:path'
import { Linter } from 'eslint'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/modules.js'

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

describe('modules/public-entry', () => {
  test('reports an import of a module internal', () => {
    const messages = lint(`import a from '@/overlay/internal'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('reaches inside src/overlay')
    expect(messages[0]).toContain('@/overlay')
  })

  test.each(['@/overlay', '@/overlay/index', '@/overlay/index.ts'])('allows %s', (specifier) => {
    expect(lint(`import a from '${specifier}'`)).toEqual([])
  })

  test('reports a nested internal path', () => {
    expect(lint(`import a from '@/layout-context/measurers/width'`)).toHaveLength(1)
  })

  test('reports an internal of the dock component module', () => {
    expect(lint(`import a from '@/components/dock/dock-item.vue'`)).toHaveLength(1)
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
    expect(lint(`import a from '@/overlay/internal'`, 'src/overlay/other.js')).toEqual([])
  })

  test('allows a relative import inside the same module', () => {
    expect(lint(`import a from './internal'`, 'src/overlay/other.js')).toEqual([])
  })

  test('reports a relative import reaching into a module', () => {
    expect(lint(`import a from '../../overlay/internal'`)).toHaveLength(1)
  })

  test('allows a relative import of the index', () => {
    expect(lint(`import a from '../../overlay/index'`)).toEqual([])
  })

  test('ignores modules that do not own an entry', () => {
    expect(lint(`import a from '@/utils/internal'`)).toEqual([])
  })

  test('ignores a package import', () => {
    expect(lint(`import a from 'overlay/internal'`)).toEqual([])
  })

  test('reports a dynamic import', () => {
    expect(lint(`const m = import('@/overlay/internal')`)).toHaveLength(1)
  })

  test('reports a named re-export', () => {
    expect(lint(`export { a } from '@/overlay/internal'`)).toHaveLength(1)
  })

  test('reports a star re-export', () => {
    expect(lint(`export * from '@/overlay/internal'`)).toHaveLength(1)
  })

  test('ignores a local export without a source', () => {
    expect(lint(`const a = 1\nexport { a }`)).toEqual([])
  })

  test('skips files outside src', () => {
    expect(lint(`import a from '@/overlay/internal'`, 'tests/x.js')).toEqual([])
  })
})
