import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox, lines } from './sandbox.js'

const MODULES_RULE = readFileSync(
  resolve(import.meta.dirname, '../../../../scripts/lint-rules/modules.js'),
  'utf8'
)

afterEach(cleanupSandboxes)

const where = (violations) => violations.map(({ file, line }) => `${file}:${line}`)

const HOOKS = lines(
  "import { live } from '../live-read'",
  "export { decks } from './table'",
  'export const useDecks = live(deckList)',
  'export const useDeck = live(deckById)'
)

const ROUTER = lines(
  "import { Shell as ShellView } from '@/views/shell'",
  "const Dashboard = () => import('@/views/dashboard/index.vue')",
  "const Callback = () => import('@/views/auth').then((module) => module.Callback)",
  'const routes = [',
  '  { path: "/", component: ShellView },',
  '  { path: "/dashboard", component: Dashboard },',
  '  { path: "/auth", component: Callback }',
  ']'
)

const MODALS = lines(
  'export const MODALS = {',
  "  settings: { load: () => import('@/views/settings').then((module) => module.Settings) }",
  '}'
)

const BASE = {
  'src/data/decks/index.ts': HOOKS,
  'src/router/index.ts': ROUTER,
  'src/modals/index.ts': MODALS,
  'src/views/shell/index.ts': "export { default as Shell } from './shell.vue'",
  'src/views/shell/shell.vue': '<template />',
  'src/views/auth/index.ts': "export { default as Callback } from './callback.vue'",
  'src/views/auth/callback.vue': '<template />',
  'src/views/settings/index.ts': "export { default as Settings } from './index.vue'",
  'src/views/settings/index.vue': '<template />',
  'src/views/dashboard/index.vue': '<template />'
}

const check = (files) =>
  createSandbox({
    files: { ...BASE, ...files },
    untracked: { 'scripts/lint-rules/modules.js': MODULES_RULE },
    checks: ['live-hooks-in-screens']
  }).runCheck('live-hooks-in-screens')

const usesDecks = (from = '@/data/decks') =>
  lines('<script setup lang="ts">', `import { useDecks } from '${from}'`, '</script>')

describe('live-hooks-in-screens', () => {
  it('lets every route and modal root import a live hook, static, dynamic or through a barrel', () => {
    const result = check({
      'src/views/shell/shell.vue': usesDecks(),
      'src/views/dashboard/index.vue': usesDecks(),
      'src/views/auth/callback.vue': usesDecks(),
      'src/views/settings/index.vue': usesDecks()
    })

    expect(result).toEqual([])
  })

  it('flags a component or composable that is not a screen root', () => {
    const result = check({
      'src/views/dashboard/deck-grid.vue': usesDecks(),
      'src/views/dashboard/composables/decks.ts': lines(
        "import { decks } from '@/data/decks'",
        "import { type useDeck as d } from '../../../data/decks'"
      )
    })

    expect(where(result)).toEqual([
      'src/views/dashboard/composables/decks.ts:2',
      'src/views/dashboard/deck-grid.vue:2'
    ])
  })

  it('flags re-exporting a live hook and importing its module as a namespace', () => {
    const result = check({
      'src/composables/decks.ts': "export { useDecks } from '@/data/decks'",
      'src/composables/all.ts': "import * as data from '@/data/decks/index.ts'"
    })

    expect(where(result)).toEqual(['src/composables/all.ts:1', 'src/composables/decks.ts:1'])
  })

  it('flags a wildcard re-export of a module that defines live hooks', () => {
    const result = check({ 'src/composables/all.ts': "export * from '@/data/decks'" })

    expect(where(result)).toEqual(['src/composables/all.ts:1'])
  })

  it('ignores other exports of a module that defines live hooks', () => {
    expect(
      check({ 'src/views/dashboard/grid.vue': "import { decks } from '@/data/decks'" })
    ).toEqual([])
  })

  describe('through a module barrel', () => {
    const DATA = {
      'src/composables/data/decks.ts': lines(
        "import { live } from './live-read'",
        'export const useDecks = live(deckList)'
      ),
      'src/composables/data/index.ts': "export { useDecks as useAllDecks } from './decks'"
    }
    const usesBarrel = lines(
      '<script setup lang="ts">',
      "import { useAllDecks } from '@/composables/data'",
      '</script>'
    )

    it('lets the barrel pass its own hooks through and a screen root import them', () => {
      expect(check({ ...DATA, 'src/views/dashboard/index.vue': usesBarrel })).toEqual([])
    })

    it('lets a barrel pass hooks through a wildcard re-export', () => {
      const result = check({
        ...DATA,
        'src/composables/data/index.ts': "export * from './decks'",
        'src/views/dashboard/index.vue': usesDecks('@/composables/data')
      })

      expect(result).toEqual([])
    })

    it('flags a barrel re-exporting hooks as a namespace', () => {
      const result = check({
        ...DATA,
        'src/composables/data/index.ts': "export * as decks from './decks'",
        'src/views/dashboard/deck-grid.vue': lines(
          '<script setup lang="ts">',
          "import { decks } from '@/composables/data'",
          '</script>'
        )
      })

      expect(where(result)).toEqual(['src/composables/data/index.ts:1'])
    })

    it('flags a non-screen import through the barrel, named or as a namespace', () => {
      const result = check({
        ...DATA,
        'src/views/dashboard/deck-grid.vue': usesBarrel,
        'src/views/dashboard/composables/all.ts': "import * as data from '@/composables/data'"
      })

      expect(where(result)).toEqual([
        'src/views/dashboard/composables/all.ts:1',
        'src/views/dashboard/deck-grid.vue:2'
      ])
    })

    it('still flags a non-screen import straight from the defining file', () => {
      const result = check({
        ...DATA,
        'src/views/dashboard/deck-grid.vue': usesDecks('@/composables/data/decks')
      })

      expect(where(result)).toEqual(['src/views/dashboard/deck-grid.vue:2'])
    })

    it('flags a barrel re-exporting hooks from another module', () => {
      const result = check({
        ...DATA,
        'src/composables/data/index.ts': "export { useDecks } from '@/data/decks'"
      })

      expect(where(result)).toEqual(['src/composables/data/index.ts:1'])
    })

    it('flags a re-export from a file that is not the module barrel', () => {
      const result = check({
        ...DATA,
        'src/composables/data/more.ts': "export { useDecks } from './decks'"
      })

      expect(where(result)).toEqual(['src/composables/data/more.ts:1'])
    })
  })

  it('reports a registry entry it cannot resolve to a component file', () => {
    const result = check({
      'src/modals/index.ts': "export const M = { x: { load: () => import('@/views/missing') } }"
    })

    expect(where(result)).toEqual(['src/modals/index.ts:1'])
  })
})
