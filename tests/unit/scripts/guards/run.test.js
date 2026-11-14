import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const fakeCheck = (id, violationFiles, extra = '') => `
export default {
  id: '${id}',
  description: 'fake',
  run: () => ${JSON.stringify(violationFiles)}.map((file, index) => ({ file, line: index + 1, message: 'bad ${id}' }))${extra}
}
`

describe('run', () => {
  it('passes with exit 0 when every check is within its baseline', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', []) } })
    const result = sandbox.run()
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('Guards passed. 1 checks ran.')
  })

  it('fails with exit 1 and lists each violation when a file exceeds its baseline', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['a.ts']) } })
    const result = sandbox.run()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('[one] a.ts: 1 found, 0 allowed')
    expect(result.stderr).toContain('a.ts:1  bad one')
    expect(result.stderr).toContain('Guards failed. 1 checks ran.')
  })

  it('passes when violations are covered by the baseline', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['a.ts']) } })
    sandbox.write('scripts/guards/baselines/one.json', '{"a.ts":1}')
    expect(sandbox.run().status).toBe(0)
  })

  it('fails on a stale baseline and names the update command', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', []) } })
    sandbox.write('scripts/guards/baselines/one.json', '{"a.ts":2}')
    const result = sandbox.run()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('baseline allows 2 but only 0 remain')
    expect(result.stderr).toContain('run.ts one --update-baseline')
  })

  it('--update-baseline writes sorted count baselines and exits 0', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['b.ts', 'a.ts']) } })
    const result = sandbox.run('--update-baseline')
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('one: baseline written (2 violations)')
    expect(sandbox.read('scripts/guards/baselines/one.json')).toBe(
      '{\n  "a.ts": 1,\n  "b.ts": 1\n}\n'
    )
  })

  it("--update-baseline calls a check's update() instead of writing a count baseline", () => {
    const sandbox = createSandbox({
      customChecks: {
        one: fakeCheck('one', ['a.ts'], `,\n  update: () => ['snapshot.txt (3 lines)']`)
      }
    })
    const result = sandbox.run('--update-baseline')
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('one: wrote snapshot.txt (3 lines)')
    expect(sandbox.exists('scripts/guards/baselines/one.json')).toBe(false)
  })

  it('runs only the checks named by id', () => {
    const sandbox = createSandbox({
      customChecks: { one: fakeCheck('one', ['a.ts']), two: fakeCheck('two', []) }
    })
    const only = sandbox.run('two')
    expect(only.status).toBe(0)
    expect(only.stdout).toContain('Guards passed. 1 checks ran.')
    expect(sandbox.run('one').status).toBe(1)
  })

  it('prints a remaining-violations row per check, aligned, on a passing run', () => {
    const sandbox = createSandbox({
      customChecks: { one: fakeCheck('one', ['a.ts', 'a.ts', 'b.ts']), tiny: fakeCheck('tiny', []) }
    })
    sandbox.write('scripts/guards/baselines/one.json', '{"a.ts":2,"b.ts":1}')
    const result = sandbox.run()
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('Remaining violations')
    expect(result.stdout).toContain('  one       3 in 2 files')
    expect(result.stdout).toContain('  tiny      0 in 0 files')
  })

  it('prints the summary even when a check fails', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['a.ts']) } })
    const result = sandbox.run()
    expect(result.status).toBe(1)
    expect(result.stdout).toContain('Remaining violations')
    expect(result.stdout).toContain('one')
  })

  it('adds a lint row per allowlist when no id filter is given', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', []) } })
    sandbox.write('scripts/guards/baselines/lint/layers.one-way.json', '{"a.ts":3,"b.ts":2}')
    sandbox.write('scripts/guards/baselines/lint/max-lines.json', '["c.ts"]')
    const { stdout } = sandbox.run()
    expect(stdout).toMatch(/lint layers\/one-way\s+5 in 2 files/)
    expect(stdout).toMatch(/lint max-lines\s+1 in 1 files/)
  })

  it('omits lint rows when checks are filtered by id', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', []) } })
    sandbox.write('scripts/guards/baselines/lint/max-lines.json', '{"c.ts":1}')
    const { stdout } = sandbox.run('one')
    expect(stdout).toContain('Remaining violations')
    expect(stdout).not.toContain('lint max-lines')
  })

  it('omits the summary on --update-baseline runs', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['a.ts']) } })
    expect(sandbox.run('--update-baseline').stdout).not.toContain('Remaining violations')
  })

  it('applies the id filter to --update-baseline', () => {
    const sandbox = createSandbox({
      customChecks: { one: fakeCheck('one', ['a.ts']), two: fakeCheck('two', ['b.ts']) }
    })
    sandbox.run('two', '--update-baseline')
    expect(sandbox.exists('scripts/guards/baselines/two.json')).toBe(true)
    expect(sandbox.exists('scripts/guards/baselines/one.json')).toBe(false)
  })
})
