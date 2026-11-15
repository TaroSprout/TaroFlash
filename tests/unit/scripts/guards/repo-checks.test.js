import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

const REPO = resolve(import.meta.dirname, '../../../..')

afterEach(cleanupSandboxes)

const where = (violations) => violations.map(({ file, line }) => `${file}:${line}`)
const body = (n) => Array.from({ length: n }, (_, i) => `const a${i} = 1`).join('\n')

describe('no-stray-files', () => {
  const check = (files) =>
    createSandbox({ files, checks: ['no-stray-files'] }).runCheck('no-stray-files')

  it.each(['a.bak', 'a.orig', 'a.rej', 'a.swp', 'notes.txt~', 'file.json-e'])(
    'flags %s',
    (file) => {
      expect(where(check({ [file]: 'x' }))).toEqual([`${file}:1`])
    }
  )

  it('does not flag ordinary files', () => {
    expect(check({ 'a.ts': 'x', 'backup.md': 'x', 'src/orig/a.ts': 'x' })).toEqual([])
  })
})

describe('sfc-max-lines', () => {
  const check = (files) =>
    createSandbox({ files, checks: ['sfc-max-lines'] }).runCheck('sfc-max-lines')

  it('allows a 250-line SFC and counts comment lines toward the limit', () => {
    expect(check({ 'src/x/a.vue': body(250) })).toEqual([])
    expect(check({ 'src/x/b.vue': `${body(249)}\n<!-- c -->\n// c\n` })).toHaveLength(1)
  })

  it('flags each line over the limit at lines past 250', () => {
    expect(where(check({ 'src/x/a.vue': body(252) }))).toEqual([
      'src/x/a.vue:251',
      'src/x/a.vue:252'
    ])
  })

  it('ignores non-vue files and files outside src', () => {
    expect(check({ 'src/x/a.ts': body(300), 'docs/a.vue': body(300) })).toEqual([])
  })

  it('scans a .vue file directly under src', () => {
    expect(where(check({ 'src/App.vue': body(251) }))).toEqual(['src/App.vue:251'])
  })
})

describe('ts-max-lines', () => {
  const check = (files) =>
    createSandbox({ files, checks: ['ts-max-lines'] }).runCheck('ts-max-lines')

  it('excludes comments and blanks from the count', () => {
    expect(check({ 'src/x/a.ts': `${body(250)}\n// c\n\n/* b */\n` })).toEqual([])
  })

  it('flags src and scripts ts files over the limit', () => {
    const result = check({ 'src/x/a.ts': body(251), 'scripts/x/b.ts': body(252) })
    expect(where(result)).toEqual(['scripts/x/b.ts:251', 'scripts/x/b.ts:252', 'src/x/a.ts:251'])
  })

  it('ignores vue files and ts outside src and scripts', () => {
    expect(check({ 'src/x/a.vue': body(300), 'tests/a.ts': body(300) })).toEqual([])
  })
})

describe('generated-files-fresh', () => {
  const gen = (text) => `export function render() { return ${JSON.stringify(text)} }`
  const GEN_FILES = {
    'src/styles/palettes.gen.css': 'p1\np2\n',
    'src/styles/motion.gen.css': 'm1\n',
    'src/styles/overlay-downgrade.gen.css': 's1\n',
    'src/styles/column-tokens.gen.css': 'c1\n'
  }
  const generators = (overrides = {}) => ({
    'scripts/gen-palette-css.ts': gen(overrides.palette ?? 'p1\np2\n'),
    'scripts/gen-motion-css.ts': gen(overrides.motion ?? 'm1\n'),
    'scripts/gen-sheet-points-css.ts': gen(overrides.sheetPoints ?? 's1\n'),
    'scripts/gen-column-tokens-css.ts': gen(overrides.columnTokens ?? 'c1\n')
  })
  const check = (files, overrides) =>
    createSandbox({
      files,
      untracked: generators(overrides),
      checks: ['generated-files-fresh']
    }).runCheck('generated-files-fresh')

  it('returns nothing when every generated file matches its generator', () => {
    expect(check(GEN_FILES)).toEqual([])
  })

  it('flags a tampered file at the first differing line', () => {
    const result = check({ ...GEN_FILES, 'src/styles/palettes.gen.css': 'p1\nEDITED\n' })
    expect(result).toEqual([
      {
        file: 'src/styles/palettes.gen.css',
        line: 2,
        message: 'Generated file is stale or hand-edited; run `gen:palette-css`'
      }
    ])
  })

  it('flags a file that gained trailing lines at the first extra line', () => {
    const result = check({ ...GEN_FILES, 'src/styles/motion.gen.css': 'm1\nextra\n' })
    expect(where(result)).toEqual(['src/styles/motion.gen.css:2'])
  })

  it('flags a generated file missing from disk', () => {
    const { 'src/styles/motion.gen.css': _omitted, ...rest } = GEN_FILES
    const result = check(rest)
    expect(result).toEqual([
      {
        file: 'src/styles/motion.gen.css',
        line: 1,
        message: 'Generated file is missing; run `gen:motion-css`'
      }
    ])
  })

  it('flags a tracked *.gen.* file with no known generator', () => {
    const result = check({ ...GEN_FILES, 'src/styles/mystery.gen.css': 'x' })
    expect(result).toEqual([
      {
        file: 'src/styles/mystery.gen.css',
        line: 1,
        message: 'Generated file has no known generator'
      }
    ])
  })
})

describe('public-surface-snapshot', () => {
  const FILES = {
    'src/overlay/index.ts':
      'export const open = (n: number): string => String(n)\nexport type Id = string\n',
    'src/layout-context/index.ts': 'export const frame = 1\n',
    'src/components/dock/index.ts': 'export enum Side { Left, Right }\n',
    'src/components/dock/panel.vue':
      '<script setup lang="ts">\ndefineProps<{ title: string; open?: boolean }>()\ndefineEmits<{ close: [] }>()\ndefineExpose({ focus, blur })\n</script>\n<template><div /></template>\n'
  }
  const SURFACE = 'scripts/guards/surfaces'
  const sandbox = () => createSandbox({ files: FILES, checks: ['public-surface-snapshot'] })
  const update = (box) => box.runCheck('public-surface-snapshot', 'update')

  it('update writes one snapshot per module describing exported types and vue macros', () => {
    const box = sandbox()
    const written = update(box)
    expect(written).toHaveLength(3)
    expect(box.read(`${SURFACE}/overlay.api.txt`)).toBe(
      'src/overlay/index.ts :: open: (n: number) => string\nsrc/overlay/index.ts :: type Id :: export type Id = string\n'
    )
    expect(box.read(`${SURFACE}/components-dock.api.txt`)).toBe(
      [
        'src/components/dock/index.ts :: enum Side { Left, Right }',
        'src/components/dock/panel.vue :: prop title: string',
        'src/components/dock/panel.vue :: prop open?: boolean',
        'src/components/dock/panel.vue :: emit close: []',
        'src/components/dock/panel.vue :: expose blur, focus',
        ''
      ].join('\n')
    )
  })

  it('is clean right after an update', () => {
    const box = sandbox()
    update(box)
    expect(box.runCheck('public-surface-snapshot')).toEqual([])
  })

  it('flags every module when the snapshots are missing', () => {
    const result = sandbox().runCheck('public-surface-snapshot')
    expect(where(result)).toEqual([
      `${SURFACE}/overlay.api.txt:1`,
      `${SURFACE}/layout-context.api.txt:1`,
      `${SURFACE}/components-dock.api.txt:1`
    ])
  })

  it('flags drift at the first differing line, naming the old and new entry', () => {
    const box = sandbox()
    update(box)
    box.write('src/layout-context/index.ts', 'export const frame = 1\nexport const lane = 2\n')
    const result = box.runCheck('public-surface-snapshot')
    expect(result).toHaveLength(1)
    expect(result[0].file).toBe(`${SURFACE}/layout-context.api.txt`)
    expect(result[0].line).toBe(2)
    expect(result[0].message).toContain('src/layout-context public surface changed (')
    expect(result[0].message).toContain('src/layout-context/index.ts :: lane: 2')
  })

  it('records a defineSlots contract and flags drift when only the slot changes', () => {
    const slotted = (slot) =>
      `<script setup lang="ts">\ndefineSlots<{ ${slot} }>()\n</script>\n<template><div /></template>\n`
    const box = createSandbox({
      files: { ...FILES, 'src/components/dock/slotted.vue': slotted('default(): unknown') },
      checks: ['public-surface-snapshot']
    })
    update(box)
    expect(box.read(`${SURFACE}/components-dock.api.txt`)).toContain(
      'src/components/dock/slotted.vue :: slot default(): unknown'
    )
    box.write(
      'src/components/dock/slotted.vue',
      slotted('default(props: { open: boolean }): unknown')
    )
    const result = box.runCheck('public-surface-snapshot')
    expect(result).toHaveLength(1)
    expect(result[0].file).toBe(`${SURFACE}/components-dock.api.txt`)
    expect(result[0].message).toContain('slot default(props: { open: boolean }): unknown')
  })
})

describe('real repo smoke', () => {
  it('every guard passes against the current repo', () => {
    const result = spawnSync('node', ['scripts/guards/run.ts'], { cwd: REPO, encoding: 'utf8' })
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  }, 180000)
})
