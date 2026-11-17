import { spawnSync } from 'node:child_process'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const BASE = 'scripts/guards/baselines/one.json'

const git = (sandbox, ...args) => {
  const result = spawnSync('git', args, { cwd: sandbox.root, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(result.stderr)
  return result.stdout.trim()
}

const commit = (sandbox, message) => {
  git(sandbox, 'add', '-A')
  git(sandbox, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', message)
  return git(sandbox, 'rev-parse', 'HEAD')
}

const shrinkOnly = (sandbox, ...args) => {
  const result = spawnSync('node', ['scripts/guards/shrink-only.ts', ...args], {
    cwd: sandbox.root,
    encoding: 'utf8'
  })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

const baseWith = (content) => {
  const sandbox = createSandbox()
  sandbox.write(BASE, content)
  const ref = commit(sandbox, 'base')
  return { sandbox, ref }
}

describe('shrink-only', () => {
  it('exits 2 with usage when no base ref is given', () => {
    const result = shrinkOnly(createSandbox())
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('Usage: node scripts/guards/shrink-only.ts <base-ref>')
  })

  it('passes when counts are unchanged', () => {
    const { sandbox, ref } = baseWith('{"a.ts":2}')
    const result = shrinkOnly(sandbox, ref)
    expect(result.status).toBe(0)
    expect(result.stdout).toContain(`Allowlists only shrank against ${ref}.`)
  })

  it('passes when a count drops or an entry is removed', () => {
    const { sandbox, ref } = baseWith('{"a.ts":3,"b.ts":1}')
    sandbox.write(BASE, '{"a.ts":2}')
    expect(shrinkOnly(sandbox, ref).status).toBe(0)
  })

  it('passes when the baseline file is deleted', () => {
    const { sandbox, ref } = baseWith('{"a.ts":3}')
    git(sandbox, 'rm', '-q', '-f', BASE)
    expect(shrinkOnly(sandbox, ref).status).toBe(0)
  })

  it('fails and names the file when a count grows', () => {
    const { sandbox, ref } = baseWith('{"a.ts":1}')
    sandbox.write(BASE, '{"a.ts":2}')
    const result = shrinkOnly(sandbox, ref)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`Allowlists grew against ${ref}`)
    expect(result.stderr).toContain(`${BASE}: a.ts allows 2, base allowed 1`)
  })

  it('fails when a new file entry appears, treating a missing base entry as 0', () => {
    const { sandbox, ref } = baseWith('{"a.ts":1}')
    sandbox.write(BASE, '{"a.ts":1,"b.ts":1}')
    const result = shrinkOnly(sandbox, ref)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('b.ts allows 1, base allowed 0')
    expect(result.stderr).not.toContain('a.ts allows')
  })

  it('fails when a baseline file did not exist at the base ref', () => {
    const sandbox = createSandbox()
    sandbox.write('README.md', 'x')
    const ref = commit(sandbox, 'base')
    sandbox.write(BASE, '{"a.ts":1}')
    git(sandbox, 'add', BASE)
    const result = shrinkOnly(sandbox, ref)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain(`${BASE}: a.ts allows 1, base allowed 0`)
  })

  it('reads the legacy array format as count 1 per file on both sides', () => {
    const { sandbox, ref } = baseWith('["a.ts"]')
    sandbox.write(BASE, '{"a.ts":1}')
    expect(shrinkOnly(sandbox, ref).status).toBe(0)
    sandbox.write(BASE, '{"a.ts":2}')
    expect(shrinkOnly(sandbox, ref).stderr).toContain('a.ts allows 2, base allowed 1')
  })

  it('checks nested baselines such as lint allowlists', () => {
    const sandbox = createSandbox()
    sandbox.write('scripts/guards/baselines/lint/max-lines.json', '{"a.ts":1}')
    const ref = commit(sandbox, 'base')
    sandbox.write('scripts/guards/baselines/lint/max-lines.json', '{"a.ts":4}')
    const result = shrinkOnly(sandbox, ref)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('lint/max-lines.json: a.ts allows 4, base allowed 1')
  })

  describe('renamed source files', () => {
    const renamedSandbox = () => {
      const sandbox = createSandbox()
      sandbox.write('src/old.ts', 'export const value = 1\n')
      sandbox.write(BASE, '{"src/old.ts":2}')
      const ref = commit(sandbox, 'base')
      git(sandbox, 'mv', 'src/old.ts', 'src/new.ts')
      return { sandbox, ref }
    }

    it('passes when the entry moves to the renamed path at the same count', () => {
      const { sandbox, ref } = renamedSandbox()
      sandbox.write(BASE, '{"src/new.ts":2}')
      expect(shrinkOnly(sandbox, ref).status).toBe(0)
    })

    it('passes when a non-ASCII path is renamed to another non-ASCII path at the same count', () => {
      const sandbox = createSandbox()
      git(sandbox, 'config', 'core.quotePath', 'true')
      sandbox.write('src/café.ts', 'export const value = 1\n')
      sandbox.write(BASE, '{"src/café.ts":2}')
      const ref = commit(sandbox, 'base')
      git(sandbox, 'mv', 'src/café.ts', 'src/naïve.ts')
      sandbox.write(BASE, '{"src/naïve.ts":2}')
      expect(shrinkOnly(sandbox, ref).status).toBe(0)
    })

    it('fails when the entry moves to the renamed path with a higher count', () => {
      const { sandbox, ref } = renamedSandbox()
      sandbox.write(BASE, '{"src/new.ts":3}')
      const result = shrinkOnly(sandbox, ref)
      expect(result.status).toBe(1)
      expect(result.stderr).toContain(`${BASE}: src/new.ts allows 3, base allowed 2`)
    })

    it('fails for a brand-new file that is not a rename of a baselined one', () => {
      const { sandbox, ref } = renamedSandbox()
      sandbox.write('src/fresh.ts', 'export const other = 2\n')
      git(sandbox, 'add', 'src/fresh.ts')
      sandbox.write(BASE, '{"src/new.ts":2,"src/fresh.ts":1}')
      const result = shrinkOnly(sandbox, ref)
      expect(result.status).toBe(1)
      expect(result.stderr).toContain('src/fresh.ts allows 1, base allowed 0')
      expect(result.stderr).not.toContain('src/new.ts allows')
    })
  })
})
