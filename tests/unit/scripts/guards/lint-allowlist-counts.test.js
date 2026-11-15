import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const DIR = 'scripts/guards/baselines/lint'

const fakeVp = (diagnostics, { exitCode = 0 } = {}) =>
  [
    '#!/bin/sh',
    'if [ "$GUARDS_FULL_LINT" != "1" ]; then echo \'{"diagnostics":[]}\'; exit 0; fi',
    `cat <<'JSON'`,
    JSON.stringify({ diagnostics }),
    'JSON',
    `exit ${exitCode}`
  ].join('\n')

const diag = (code, filename) => ({ code, filename, labels: [{ span: { line: 1 } }] })

const setup = (allowlists, diagnostics, options) => {
  const sandbox = createSandbox({
    checks: ['lint-allowlist-counts'],
    vp: fakeVp(diagnostics, options)
  })
  for (const [name, content] of Object.entries(allowlists)) sandbox.write(`${DIR}/${name}`, content)
  return sandbox
}

describe('lint-allowlist-counts run', () => {
  it('passes when every file holds exactly its allowed count', () => {
    const sandbox = setup({ 'layers.one-way.json': '{"a.ts":2}', 'max-lines.json': '{"b.ts":1}' }, [
      diag('layers(one-way)', 'a.ts'),
      diag('layers(one-way)', 'a.ts'),
      diag('eslint(max-lines)', 'b.ts')
    ])
    expect(sandbox.runCheck('lint-allowlist-counts')).toEqual([])
  })

  it('reports a file with more violations than allowed, mapping plugin(rule) to plugin/rule', () => {
    const sandbox = setup({ 'layers.one-way.json': '{"a.ts":1}' }, [
      diag('layers(one-way)', 'a.ts'),
      diag('layers(one-way)', 'a.ts'),
      diag('layers(one-way)', 'a.ts')
    ])
    expect(sandbox.runCheck('lint-allowlist-counts')).toEqual([
      {
        file: 'a.ts',
        line: 1,
        message:
          'layers/one-way: 3 found, 1 allowed in scripts/guards/baselines/lint/layers.one-way.json'
      }
    ])
  })

  it('maps eslint(rule) to the bare rule name', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":1}' }, [
      diag('eslint(max-lines)', 'b.ts'),
      diag('eslint(max-lines)', 'b.ts')
    ])
    const [violation] = sandbox.runCheck('lint-allowlist-counts')
    expect(violation.message).toBe(
      'max-lines: 2 found, 1 allowed in scripts/guards/baselines/lint/max-lines.json'
    )
  })

  it('reports a stale entry when fewer violations remain and names the update command', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":3,"c.ts":1}' }, [
      diag('eslint(max-lines)', 'b.ts'),
      diag('eslint(max-lines)', 'c.ts')
    ])
    const result = sandbox.runCheck('lint-allowlist-counts')
    expect(result).toHaveLength(1)
    expect(result[0].file).toBe('b.ts')
    expect(result[0].message).toBe(
      'max-lines: allowlist says 3 but only 1 remain. Run node scripts/guards/run.ts lint-allowlist-counts --update-baseline to lock in the drop.'
    )
  })

  it('reports an allowlisted file with no remaining violations as stale at zero', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":1}' }, [])
    const [violation] = sandbox.runCheck('lint-allowlist-counts')
    expect(violation.message).toContain('allowlist says 1 but only 0 remain')
  })

  it('does not report violations in files absent from the allowlist', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":1}' }, [
      diag('eslint(max-lines)', 'b.ts'),
      diag('eslint(max-lines)', 'other.ts')
    ])
    expect(sandbox.runCheck('lint-allowlist-counts')).toEqual([])
  })

  it('ignores diagnostics for rules without an allowlist and diagnostics missing a code or file', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":1}' }, [
      diag('eslint(max-lines)', 'b.ts'),
      diag('eslint(no-console)', 'b.ts'),
      { filename: 'b.ts' },
      { code: 'eslint(max-lines)' }
    ])
    expect(sandbox.runCheck('lint-allowlist-counts')).toEqual([])
  })

  it('counts a legacy array allowlist as one per file', () => {
    const sandbox = setup({ 'max-lines.json': '["b.ts"]' }, [
      diag('eslint(max-lines)', 'b.ts'),
      diag('eslint(max-lines)', 'b.ts')
    ])
    expect(sandbox.runCheck('lint-allowlist-counts')[0].message).toContain('2 found, 1 allowed')
  })

  it('reads diagnostics from stdout when vp exits non-zero', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":1}' }, [diag('eslint(max-lines)', 'b.ts')], {
      exitCode: 1
    })
    expect(sandbox.runCheck('lint-allowlist-counts')).toEqual([])
  })

  it('runs vp with GUARDS_FULL_LINT=1 so allowlisted files are not hidden', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":1}' }, [diag('eslint(max-lines)', 'b.ts')])
    expect(sandbox.runCheck('lint-allowlist-counts')).toEqual([])
  })
})

describe('lint-allowlist-counts update', () => {
  it('rewrites each allowlist from the actual counts, sorted, dropping cleared files', () => {
    const sandbox = setup(
      { 'max-lines.json': '{"gone.ts":2,"b.ts":5}', 'layers.one-way.json': '{"a.ts":1}' },
      [
        diag('eslint(max-lines)', 'z.ts'),
        diag('eslint(max-lines)', 'b.ts'),
        diag('eslint(max-lines)', 'b.ts')
      ]
    )
    expect(sandbox.runCheck('lint-allowlist-counts', 'update')).toEqual([
      'scripts/guards/baselines/lint/layers.one-way.json',
      'scripts/guards/baselines/lint/max-lines.json'
    ])
    expect(sandbox.read(`${DIR}/max-lines.json`)).toBe('{\n  "b.ts": 2,\n  "z.ts": 1\n}\n')
    expect(sandbox.read(`${DIR}/layers.one-way.json`)).toBe('{}\n')
  })

  it('leaves the check passing afterwards', () => {
    const sandbox = setup({ 'max-lines.json': '{"b.ts":9}' }, [diag('eslint(max-lines)', 'b.ts')])
    sandbox.runCheck('lint-allowlist-counts', 'update')
    expect(sandbox.runCheck('lint-allowlist-counts')).toEqual([])
  })
})
