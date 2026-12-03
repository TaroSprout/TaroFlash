import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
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
    'src/styles/column-tokens.gen.css': 'c1\n'
  }
  const generators = (overrides = {}) => ({
    'scripts/gen-palette-css.ts': gen(overrides.palette ?? 'p1\np2\n'),
    'scripts/gen-motion-css.ts': gen(overrides.motion ?? 'm1\n'),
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

describe('module-has-entry', () => {
  const rule = readFileSync(resolve(REPO, 'scripts/lint-rules/modules.js'), 'utf8')
  const check = (files) =>
    createSandbox({
      files,
      untracked: { 'scripts/lint-rules/modules.js': rule },
      checks: ['module-has-entry']
    }).runCheck('module-has-entry')

  it('passes a module that has an index.ts', () => {
    expect(
      check({ 'src/composables/deck/index.ts': 'x', 'src/composables/deck/a.ts': 'x' })
    ).toEqual([])
  })

  it('passes a module whose entry is index.vue', () => {
    expect(
      check({ 'src/views/deck-settings/index.vue': 'x', 'src/views/deck-settings/a.ts': 'x' })
    ).toEqual([])
  })

  it('flags a module with no index', () => {
    expect(check({ 'src/composables/deck/a.ts': 'x' })).toEqual([
      {
        file: 'src/composables/deck',
        line: 1,
        message:
          'src/composables/deck has no index file. Add src/composables/deck/index.ts re-exporting what outside code imports.'
      }
    ])
  })

  it('does not count a nested index as the module entry', () => {
    expect(where(check({ 'src/api/decks/mutations/index.ts': 'x' }))).toEqual(['src/api/decks:1'])
  })

  it('passes a folder outside any module without an index', () => {
    expect(check({ 'src/utils/x/a.ts': 'x' })).toEqual([])
  })

  it('flags a root-level module with no index', () => {
    expect(where(check({ 'src/layout-context/a.ts': 'x' }))).toEqual(['src/layout-context:1'])
  })

  it('flags a kit component folder with no index', () => {
    expect(where(check({ 'src/components/ui-kit/button/a.vue': 'x' }))).toEqual([
      'src/components/ui-kit/button:1'
    ])
  })

  it('passes a kit component folder with an index', () => {
    expect(
      check({
        'src/components/ui-kit/button/index.vue': 'x',
        'src/components/ui-kit/button/a.vue': 'x'
      })
    ).toEqual([])
  })
})

describe('no-dead-testid-in-section', () => {
  const check = (files) =>
    createSandbox({ files, checks: ['no-dead-testid-in-section'] }).runCheck(
      'no-dead-testid-in-section'
    )
  const map = (elements, dynamic = []) =>
    `export const MAP = ${JSON.stringify({ block: 'shop-detail', elements, dynamic })}`
  const SRC = {
    'src/shop/detail.vue':
      '<div data-testid="shop-detail__owned-count" />\n<i :data-testid="`shop-detail__option-${o}`" />'
  }

  it('passes when every element and dynamic prefix is written in src', () => {
    const files = { ...SRC, 'tests/support/shop/selectors.js': map(['owned-count'], ['option-']) }
    expect(check(files)).toEqual([])
  })

  it('flags an element nothing in src writes', () => {
    const files = { ...SRC, 'tests/support/shop/selectors.js': map(['owned']) }
    const messages = check(files).map(({ message }) => message)
    expect(messages).toEqual([
      'shop-detail__owned is declared in the selector map but nothing in src/** writes it'
    ])
  })

  it('flags a dynamic prefix nothing in src writes', () => {
    const files = { ...SRC, 'tests/support/shop/selectors.js': map([], ['tab-']) }
    expect(check(files)).toHaveLength(1)
  })

  it('does not count a dynamic testid as a static element', () => {
    const files = { ...SRC, 'tests/support/shop/selectors.js': map(['option-']) }
    expect(check(files)).toHaveLength(1)
  })
})

describe('every check', () => {
  const CHECKS = resolve(REPO, 'scripts/guards/checks')
  const names = readdirSync(CHECKS).filter((name) => name.endsWith('.ts'))
  const explanationOf = (name) => {
    const code = `const { default: check } = await import('./scripts/guards/checks/${name}')\nconsole.log(JSON.stringify({ why: check.why, fix: check.fix }))`
    const result = spawnSync('node', ['--input-type=module', '-e', code], {
      cwd: REPO,
      encoding: 'utf8'
    })
    return JSON.parse(result.stdout)
  }

  it.each(names)('%s declares a non-empty why and fix', (name) => {
    const { why, fix } = explanationOf(name)
    expect(why.trim()).not.toBe('')
    expect(fix.trim()).not.toBe('')
  })
})

describe('real repo smoke', () => {
  it('every guard passes against the current repo', () => {
    const result = spawnSync('node', ['scripts/guards/run.ts'], { cwd: REPO, encoding: 'utf8' })
    expect(result.stderr).toBe('')
    expect(result.status).toBe(0)
  }, 180000)
})
