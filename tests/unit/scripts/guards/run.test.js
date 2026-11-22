import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const fakeCheck = (id, violationFiles, extra = '') => `
export default {
  id: '${id}',
  description: 'fake',
  why: 'why ${id}',
  fix: 'fix ${id}',
  run: () => ${JSON.stringify(violationFiles)}.map((file, index) => ({ file, line: index + 1, message: 'bad ${id}' }))${extra}
}
`

const checkOf = (violations, explanation = "why: 'why one',\n  fix: 'fix one',") => `
export default {
  id: 'one',
  description: 'fake',
  ${explanation}
  run: () => ${JSON.stringify(violations)}
}
`

const capped = (file, lines) =>
  lines.map((line) => ({ file, line, message: 'File has 256 lines, limit is 250' }))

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
    expect(result.stderr).toContain('run.ts one --ratchet')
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

  it("prints the check's why and fix under a failing file's header", () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['a.ts']) } })
    const { stderr } = sandbox.run()
    expect(stderr).toContain('[one] a.ts: 1 found, 0 allowed\n  why: why one\n  fix: fix one\n')
  })

  it('collapses one message repeated on a contiguous run of lines into a range', () => {
    const violations = capped('a.vue', [251, 252, 253, 254, 255, 256])
    const sandbox = createSandbox({ customChecks: { one: checkOf(violations) } })
    const { stderr } = sandbox.run()
    expect(stderr).toContain('a.vue:251-256 (6 times)  File has 256 lines, limit is 250')
    expect(stderr.match(/limit is 250/g)).toHaveLength(1)
  })

  it('lists the lines of a repeated message that are not contiguous', () => {
    const sandbox = createSandbox({ customChecks: { one: checkOf(capped('a.ts', [9, 3])) } })
    expect(sandbox.run().stderr).toContain('a.ts:3,9 (2 times)  File has 256 lines, limit is 250')
  })

  it('keeps distinct messages on separate lines', () => {
    const violations = [
      { file: 'a.ts', line: 1, message: 'first' },
      { file: 'a.ts', line: 2, message: 'second' }
    ]
    const { stderr } = createSandbox({ customChecks: { one: checkOf(violations) } }).run()
    expect(stderr).toContain('a.ts:1  first')
    expect(stderr).toContain('a.ts:2  second')
  })

  it('explains the grandfathered baseline when the file is allowed some violations', () => {
    const sandbox = createSandbox({ customChecks: { one: checkOf(capped('a.ts', [1, 2, 3])) } })
    sandbox.write('scripts/guards/baselines/one.json', '{"a.ts":2}')
    const { stderr } = sandbox.run()
    expect(stderr).toContain('[one] a.ts: 3 found, 2 allowed')
    expect(stderr).toContain(
      'Grandfathered at 2 in scripts/guards/baselines/one.json; any net add fails'
    )
  })

  it('omits the baseline explanation when nothing is allowed', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['a.ts']) } })
    expect(sandbox.run().stderr).not.toContain('Grandfathered')
  })

  it('emits one GitHub error annotation per collapsed message in GitHub Actions', () => {
    const violations = capped('src/a,b.vue', [251, 252])
    const sandbox = createSandbox({ customChecks: { one: checkOf(violations) } })
    const { stdout } = sandbox.runIn({ GITHUB_ACTIONS: 'true' })
    const annotations = stdout.split('\n').filter((line) => line.startsWith('::error '))
    expect(annotations).toEqual([
      '::error file=src/a%2Cb.vue,line=251,title=one::File has 256 lines, limit is 250%0A%0AWhy: why one%0AFix: fix one'
    ])
  })

  it('annotates a stale baseline in GitHub Actions', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', []) } })
    sandbox.write('scripts/guards/baselines/one.json', '{"a.ts":2}')
    const { stdout } = sandbox.runIn({ GITHUB_ACTIONS: 'true' })
    expect(stdout).toContain('::error file=a.ts,line=1,title=one::baseline allows 2 but only 0')
  })

  it('emits no annotations outside GitHub Actions', () => {
    const sandbox = createSandbox({ customChecks: { one: fakeCheck('one', ['a.ts']) } })
    expect(sandbox.run().stdout).not.toContain('::error')
  })

  it.each([
    ['no why', "fix: 'fix one',"],
    ['a blank fix', "why: 'why one',\n  fix: '  ',"]
  ])('refuses to run a check with %s', (_, explanation) => {
    const sandbox = createSandbox({ customChecks: { one: checkOf([], explanation) } })
    const result = sandbox.run()
    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('one.ts must declare a non-empty why and fix')
  })

  describe('--ratchet', () => {
    const SEED = 'scripts/guards/baselines/seed.json'
    const ONE = 'scripts/guards/baselines/one.json'
    const growing = (files = ['a.ts', 'a.ts']) => ({ one: fakeCheck('one', files) })

    it('lowers a count like a normal update and exits 0', () => {
      const sandbox = createSandbox({ customChecks: growing(['a.ts']) })
      sandbox.write(ONE, '{"a.ts":3}')
      const result = sandbox.run('--ratchet')
      expect(result.status).toBe(0)
      expect(sandbox.read(ONE)).toBe('{\n  "a.ts": 1\n}\n')
    })

    it('refuses a grown count, restores every baseline, and prints the growth', () => {
      const sandbox = createSandbox({ customChecks: growing() })
      sandbox.write(ONE, '{"a.ts":1}')
      sandbox.write(SEED, '{"z.ts":4}')
      const result = sandbox.run('--ratchet')
      expect(result.status).toBe(1)
      expect(result.stderr).toContain('Ratchet refused')
      expect(result.stderr).toContain(`${ONE}: a.ts allows 2, base allowed 1`)
      expect(sandbox.read(ONE)).toBe('{"a.ts":1}')
      expect(sandbox.read(SEED)).toBe('{"z.ts":4}')
    })

    it('refuses a brand-new baseline file and deletes it', () => {
      const sandbox = createSandbox({ customChecks: growing(['a.ts']) })
      sandbox.write(SEED, '{}')
      const result = sandbox.run('--ratchet')
      expect(result.status).toBe(1)
      expect(result.stderr).toContain(`${ONE}: a.ts allows 1, base allowed 0`)
      expect(sandbox.exists(ONE)).toBe(false)
      expect(sandbox.read(SEED)).toBe('{}')
    })

    it("rolls back growth written by a check's own update()", () => {
      const update = `,\n  update: () => { writeFileSync('scripts/guards/baselines/custom.json', '{"a.ts":5}'); return ['custom.json'] }`
      const check = `import { writeFileSync } from 'node:fs'\n${fakeCheck('one', [], update)}`
      const sandbox = createSandbox({ customChecks: { one: check } })
      sandbox.write('scripts/guards/baselines/custom.json', '{"a.ts":1}')
      const result = sandbox.run('--ratchet')
      expect(result.status).toBe(1)
      expect(result.stderr).toContain('custom.json: a.ts allows 5, base allowed 1')
      expect(sandbox.read('scripts/guards/baselines/custom.json')).toBe('{"a.ts":1}')
    })

    it('restores every baseline and exits non-zero when a later check throws', () => {
      const throwing = `
export default {
  id: 'two',
  description: 'fake',
  why: 'why two',
  fix: 'fix two',
  run: () => { throw new Error('boom') }
}
`
      const sandbox = createSandbox({ customChecks: { ...growing(), two: throwing } })
      sandbox.write(ONE, '{"a.ts":1}')
      sandbox.write(SEED, '{"z.ts":4}')
      const result = sandbox.run('--ratchet')
      expect(result.status).not.toBe(0)
      expect(result.stderr).toContain('boom')
      expect(sandbox.read(ONE)).toBe('{"a.ts":1}')
      expect(sandbox.read(SEED)).toBe('{"z.ts":4}')
    })

    it('wins over --update-baseline when both are passed', () => {
      const sandbox = createSandbox({ customChecks: growing() })
      sandbox.write(SEED, '{}')
      const result = sandbox.run('--update-baseline', '--ratchet')
      expect(result.status).toBe(1)
      expect(sandbox.exists(ONE)).toBe(false)
    })

    it('leaves --update-baseline free to grow a baseline', () => {
      const sandbox = createSandbox({ customChecks: growing() })
      sandbox.write(SEED, '{}')
      expect(sandbox.run('--update-baseline').status).toBe(0)
      expect(sandbox.exists(ONE)).toBe(true)
    })
  })
})
