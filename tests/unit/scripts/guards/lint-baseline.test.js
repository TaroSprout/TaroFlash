import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const DIR = 'scripts/guards/baselines/lint'

const evaluate = (sandbox, expression, env = '') =>
  sandbox.evaluate(
    `${env}import * as lintBaseline from './scripts/guards/lint-baseline.ts'\nconsole.log(JSON.stringify(${expression} ?? null))`
  )

const overrides = (sandbox, env) => evaluate(sandbox, 'lintBaseline.lintBaselineOverrides()', env)

describe('lintBaselineOverrides', () => {
  it('returns nothing when the lint baseline directory is missing', () => {
    expect(overrides(createSandbox())).toEqual([])
  })

  it('maps plugin.rule.json to plugin/rule and a bare name to itself', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/layers.one-way.json`, '{"a.ts":2}')
    sandbox.write(`${DIR}/max-lines.json`, '{"b.ts":1,"c.ts":4}')
    expect(overrides(sandbox)).toEqual([
      { files: ['a.ts'], rules: { 'layers/one-way': 'off' } },
      { files: ['b.ts', 'c.ts'], rules: { 'max-lines': 'off' } }
    ])
  })

  it('treats the legacy array format as one violation per file', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/max-lines.json`, '["b.ts","c.ts"]')
    expect(overrides(sandbox)).toEqual([{ files: ['b.ts', 'c.ts'], rules: { 'max-lines': 'off' } }])
  })

  it('drops entries whose file list is empty', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/max-lines.json`, '{}')
    sandbox.write(`${DIR}/other.rule.json`, '{"z.ts":3}')
    expect(overrides(sandbox)).toEqual([{ files: ['z.ts'], rules: { 'other/rule': 'off' } }])
  })

  it('ignores non-json files', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/notes.txt`, 'x')
    expect(overrides(sandbox)).toEqual([])
  })

  it('returns nothing when GUARDS_FULL_LINT is 1', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/max-lines.json`, '{"b.ts":1}')
    expect(overrides(sandbox, "process.env.GUARDS_FULL_LINT = '1'\n")).toEqual([])
  })

  it('still applies overrides for any other GUARDS_FULL_LINT value', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/max-lines.json`, '{"b.ts":1}')
    expect(overrides(sandbox, "process.env.GUARDS_FULL_LINT = '0'\n")).toEqual([
      { files: ['b.ts'], rules: { 'max-lines': 'off' } }
    ])
  })
})

describe('ruleName', () => {
  it.each([
    ['layers.one-way.json', 'layers/one-way'],
    ['max-lines.json', 'max-lines'],
    ['test-hygiene.no-fixed-wait.json', 'test-hygiene/no-fixed-wait']
  ])('maps %s to %s', (fileName, rule) => {
    expect(evaluate(createSandbox(), `lintBaseline.ruleName('${fileName}')`)).toBe(rule)
  })
})

describe('readLintAllowlists', () => {
  it('returns nothing without a baseline directory', () => {
    expect(evaluate(createSandbox(), 'lintBaseline.readLintAllowlists()')).toEqual([])
  })

  it('reads counts objects and expands arrays to count 1, sorted by file name', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/max-lines.json`, '["a.ts","b.ts"]')
    sandbox.write(`${DIR}/layers.one-way.json`, '{"c.ts":3}')
    sandbox.write(`${DIR}/readme.md`, 'x')
    expect(evaluate(sandbox, 'lintBaseline.readLintAllowlists()')).toEqual([
      { rule: 'layers/one-way', fileName: 'layers.one-way.json', counts: { 'c.ts': 3 } },
      { rule: 'max-lines', fileName: 'max-lines.json', counts: { 'a.ts': 1, 'b.ts': 1 } }
    ])
  })
})

describe('writeLintAllowlist', () => {
  it('writes counts sorted by file with a trailing newline and drops zero counts', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/max-lines.json`, '{}')
    evaluate(
      sandbox,
      "lintBaseline.writeLintAllowlist('max-lines.json', { 'b.ts': 2, 'gone.ts': 0, 'a.ts': 1 })"
    )
    expect(sandbox.read(`${DIR}/max-lines.json`)).toBe('{\n  "a.ts": 1,\n  "b.ts": 2\n}\n')
  })

  it('writes an empty object when every count is zero', () => {
    const sandbox = createSandbox()
    sandbox.write(`${DIR}/max-lines.json`, '{}')
    evaluate(sandbox, "lintBaseline.writeLintAllowlist('max-lines.json', { 'a.ts': 0 })")
    expect(sandbox.read(`${DIR}/max-lines.json`)).toBe('{}\n')
  })
})
