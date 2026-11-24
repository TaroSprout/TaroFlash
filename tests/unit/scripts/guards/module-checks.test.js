import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox, lines } from './sandbox.js'

afterEach(cleanupSandboxes)

const where = (violations) => violations.map(({ file, line }) => `${file}:${line}`)

const CLOSED = {
  'src/api/widgets/index.ts': "export { list } from './list'\n",
  'src/api/widgets/public-api.txt': 'list\n',
  'src/api/widgets/list.ts': 'export const list = 1\n'
}

function runCheck(name, files) {
  return createSandbox({ files, checks: [name] }).runCheck(name)
}

describe('module-shape', () => {
  const check = (files) => runCheck('module-shape', files)

  it('passes a module with an entry and a declaration', () => {
    expect(check(CLOSED)).toEqual([])
  })

  it('flags a missing entry and a missing declaration on the module root', () => {
    const result = check({ 'shared/engine/a.ts': 'export const a = 1\n' })
    expect(result.map(({ message }) => message.split('.')[0])).toEqual([
      'shared/engine has no index',
      'shared/engine has no public-api'
    ])
    expect(where(result)).toEqual(['shared/engine:1', 'shared/engine:1'])
  })

  it.each([
    'supabase/functions/_common/a.ts',
    'src/stores/cart/a.ts',
    'src/views/home/a.vue',
    'src/composables/drag/a.ts',
    'src/layout-context/a.ts'
  ])('treats the folder holding %s as a module', (file) => {
    expect(check({ [file]: 'x' })).toHaveLength(2)
  })

  it('leaves loose files and leaf utility folders open', () => {
    expect(
      check({ 'src/stores/theme.ts': 'x', 'src/utils/a/b.ts': 'x', 'shared/a.ts': 'x' })
    ).toEqual([])
  })
})

describe('module-deep-import', () => {
  const check = (files) => runCheck('module-deep-import', { ...CLOSED, ...files })

  it.each([
    ["import { list } from '@/api/widgets/list'"],
    ["export { list } from '@/api/widgets/list'"],
    ["const m = await import('@/api/widgets/list')"],
    ["vi.mock('@/api/widgets/list')"],
    ["const m = require('@/api/widgets/list')"],
    ["import '../api/widgets/list.ts'"]
  ])('flags %s from outside the module', (source) => {
    expect(where(check({ 'src/router/a.ts': source }))).toEqual(['src/router/a.ts:1'])
  })

  it('flags a .vue importer and a @shared/ alias', () => {
    const result = check({
      'shared/engine/index.ts': 'export {}\n',
      'shared/engine/rules.ts': 'export {}\n',
      'src/router/a.vue': lines(
        '<script setup>',
        "import x from '@shared/engine/rules'",
        '</script>'
      )
    })
    expect(where(result)).toEqual(['src/router/a.vue:2'])
  })

  it('flags a relative import from one edge function into another', () => {
    const result = check({
      'supabase/functions/_common/index.ts': 'export {}\n',
      'supabase/functions/_common/stripe.ts': 'export {}\n',
      'supabase/functions/pay/index.ts': "import { s } from '../_common/stripe.ts'\n"
    })
    expect(where(result)).toEqual(['supabase/functions/pay/index.ts:1'])
  })

  it.each([
    ["import { list } from '@/api/widgets'"],
    ["import { list } from '@/api/widgets/index'"],
    ["import { list } from '@/api/widgets/index.ts'"],
    ["import { x } from '@/utils/a/b'"],
    ["import { ref } from 'vue'"]
  ])('allows %s', (source) => {
    expect(check({ 'src/router/a.ts': source })).toEqual([])
  })

  it('allows the module, its colocated tests, and its mirrored test suites to reach internals', () => {
    const source = "import { list } from '@/api/widgets/list'\n"
    expect(
      check({
        'src/api/widgets/other.ts': "import { list } from './list'\n",
        'src/api/widgets/list.test.ts': source,
        'tests/unit/api/widgets/list.test.js': source,
        'tests/integration/api/widgets/list.test.js': source,
        'tests/browser/api/widgets/list.test.js': source
      })
    ).toEqual([])
  })

  it('flags a test that mirrors a different module', () => {
    const source = "import { list } from '@/api/widgets/list'\n"
    expect(where(check({ 'tests/unit/api/gadgets/a.test.js': source }))).toEqual([
      'tests/unit/api/gadgets/a.test.js:1'
    ])
  })
})

describe('module-public-surface', () => {
  const check = (files) => runCheck('module-public-surface', { ...CLOSED, ...files })

  it('passes an entry whose exports match its declaration', () => {
    expect(check({})).toEqual([])
  })

  it('flags an export missing from the declaration', () => {
    const result = check({
      'src/api/widgets/index.ts': lines("export { list } from './list'", 'export const extra = 1')
    })
    expect(where(result)).toEqual(['src/api/widgets/index.ts:2'])
  })

  it('flags a declared name the entry no longer exports', () => {
    const result = check({ 'src/api/widgets/public-api.txt': 'list\ngone\n' })
    expect(where(result)).toEqual(['src/api/widgets/public-api.txt:1'])
  })

  it('flags a star export', () => {
    const result = check({ 'src/api/widgets/index.ts': "export * from './list'\n" })
    expect(result.some(({ message }) => message.startsWith('A star export'))).toBe(true)
  })

  it('reads aliased, type, and default exports by their public name', () => {
    expect(
      check({
        'src/api/widgets/index.ts': lines(
          "export { list as items, type Row } from './list'",
          "export { default } from './view.vue'"
        ),
        'src/api/widgets/public-api.txt': 'items\nRow\ndefault\n'
      })
    ).toEqual([])
  })

  it('skips a module the shape check already flags', () => {
    expect(
      runCheck('module-public-surface', { 'src/api/widgets/index.ts': 'export const a = 1' })
    ).toEqual([])
  })
})
