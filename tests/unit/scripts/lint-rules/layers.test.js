import { join } from 'node:path'
import { Linter } from 'eslint'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/layers.js'

const linter = new Linter({ configType: 'flat' })

const config = [
  {
    files: ['**/*.{js,ts}'],
    plugins: { layers: plugin },
    rules: { 'layers/one-way': 'error' },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
  }
]

function lint(source, path) {
  return linter
    .verify(source, config, { filename: join(process.cwd(), path) })
    .map((m) => m.message)
}

describe('layers/one-way', () => {
  test('allows an import within the same module', () => {
    expect(lint(`import a from '@/composables/other'`, 'src/composables/x.js')).toEqual([])
  })

  test('allows a downward import', () => {
    expect(lint(`import a from '@/utils/format'`, 'src/composables/x.js')).toEqual([])
  })

  test('reports an upward import', () => {
    const messages = lint(`import a from '@/composables/use-x'`, 'src/stores/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('stores must not import composables (higher layer)')
  })

  test('reports a sibling view import', () => {
    const messages = lint(`import a from '@/views/deck/thing'`, 'src/views/home/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('sibling pages')
  })

  test('reports a sibling feature component import', () => {
    const messages = lint(`import a from '@/components/deck/card'`, 'src/components/study/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('sibling feature components')
  })

  test.each(['ui-kit', 'layout-kit'])('allows a feature component into %s', (kit) => {
    expect(lint(`import a from '@/components/${kit}/button'`, 'src/components/study/x.js')).toEqual(
      []
    )
  })

  test('allows a view into a feature component', () => {
    expect(lint(`import a from '@/components/deck/card'`, 'src/views/home/x.js')).toEqual([])
  })

  test('allows the modal table to lazy-load a view', () => {
    expect(lint(`const m = import('@/views/settings/index.vue')`, 'src/modals/index.js')).toEqual(
      []
    )
  })

  test('reports a view importing the modal table', () => {
    const messages = lint(`import { MODALS } from '@/modals'`, 'src/views/home/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('views/home must not import modals (higher layer)')
  })

  test('reports a ui-kit import of a higher layer', () => {
    expect(
      lint(`import a from '@/components/deck/card'`, 'src/components/ui-kit/x.js')
    ).toHaveLength(1)
  })

  test('resolves a relative import', () => {
    const messages = lint(`import a from '../composables/use-x'`, 'src/stores/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables')
  })

  test('resolves a relative import that stays in the same module', () => {
    expect(lint(`import a from './y'`, 'src/stores/x.js')).toEqual([])
  })

  test('ignores a package import', () => {
    expect(lint(`import { ref } from 'vue'`, 'src/stores/x.js')).toEqual([])
  })

  test('reports a dynamic import', () => {
    expect(lint(`const m = import('@/composables/use-x')`, 'src/stores/x.js')).toHaveLength(1)
  })

  test('reports a named re-export', () => {
    expect(lint(`export { a } from '@/composables/use-x'`, 'src/stores/x.js')).toHaveLength(1)
  })

  test('reports a star re-export', () => {
    expect(lint(`export * from '@/composables/use-x'`, 'src/stores/x.js')).toHaveLength(1)
  })

  test('ignores a local export without a source', () => {
    expect(lint(`const a = 1\nexport { a }`, 'src/stores/x.js')).toEqual([])
  })

  test.each([
    '@/views/dashboard',
    '@/components/card',
    '@/components/ui-kit/button',
    '@/overlay',
    '@/modals/deck'
  ])('reports the game importing %s', (source) => {
    const messages = lint(`import a from '${source}'`, 'src/game/stage/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('(old app screens)')
  })

  test.each(['@/stores/motion', '@/layout-context', '@/composables/data', '../scenes/table'])(
    'allows the game to import %s',
    (source) => {
      expect(lint(`import a from '${source}'`, 'src/game/stage/x.js')).toEqual([])
    }
  )

  test.each(['@/game/stage', '@/game/components/card', '../../scenes/session'])(
    'reports the session importing %s',
    (source) => {
      const messages = lint(`import a from '${source}'`, 'src/game/session/machine/x.js')
      expect(messages).toHaveLength(1)
      expect(messages[0]).toContain('(the screens that show it)')
    }
  )

  test.each(['../round', '@/composables/study-session'])(
    'allows the session to import %s',
    (source) => {
      expect(lint(`import a from '${source}'`, 'src/game/session/machine/x.js')).toEqual([])
    }
  )

  test('allows a scene to import the session', () => {
    expect(lint(`import a from '@/game/session'`, 'src/game/scenes/session/x.js')).toEqual([])
  })

  test('reports the session importing old app screens', () => {
    const messages = lint(`import a from '@/overlay'`, 'src/game/session/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('(old app screens)')
  })

  test('reports an old layer importing the session', () => {
    const messages = lint(`import a from '@/game/session'`, 'src/stores/x.js')
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('(the game)')
  })

  test.each(['utils', 'stores', 'composables', 'components/card', 'views/dashboard', 'modals'])(
    'reports %s importing the game',
    (layer) => {
      const messages = lint(`import a from '@/game/stage'`, `src/${layer}/x.js`)
      expect(messages).toHaveLength(1)
      expect(messages[0]).toContain('(the game)')
    }
  )

  test('skips test files', () => {
    expect(lint(`import a from '@/composables/use-x'`, 'src/stores/x.test.js')).toEqual([])
  })

  test('skips files outside src', () => {
    expect(lint(`import a from '@/composables/use-x'`, 'tests/x.js')).toEqual([])
  })
})
