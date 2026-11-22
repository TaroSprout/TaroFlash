import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { vi } from 'vite-plus/test'

vi.setConfig({ testTimeout: 30000 })

const REPO = resolve(import.meta.dirname, '../../../..')
const GUARDS = resolve(REPO, 'scripts/guards')

const TSCONFIG = {
  compilerOptions: {
    strict: true,
    module: 'esnext',
    target: 'esnext',
    moduleResolution: 'bundler',
    allowImportingTsExtensions: true,
    noEmit: true
  },
  include: []
}

const roots = []

function put(root, path, content) {
  const full = resolve(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

function git(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(result.stderr)
}

export function cleanupSandboxes() {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
}

export function createSandbox({
  files = {},
  untracked = {},
  checks = [],
  customChecks = {},
  vp
} = {}) {
  const root = mkdtempSync(resolve(tmpdir(), 'guards-'))
  roots.push(root)

  mkdirSync(resolve(root, 'scripts/guards/checks'), { recursive: true })
  for (const name of readdirSync(GUARDS).filter((entry) => entry.endsWith('.ts'))) {
    copyFileSync(resolve(GUARDS, name), resolve(root, 'scripts/guards', name))
  }
  for (const name of checks) {
    copyFileSync(
      resolve(GUARDS, 'checks', `${name}.ts`),
      resolve(root, 'scripts/guards/checks', `${name}.ts`)
    )
  }
  for (const [name, source] of Object.entries(customChecks)) {
    put(root, `scripts/guards/checks/${name}.ts`, source)
  }

  if (vp === undefined) {
    symlinkSync(resolve(REPO, 'node_modules'), resolve(root, 'node_modules'))
  } else {
    put(root, 'node_modules/.bin/vp', vp)
    chmodSync(resolve(root, 'node_modules/.bin/vp'), 0o755)
  }
  put(root, 'package.json', '{"type":"module"}')
  put(root, 'tsconfig.app.json', JSON.stringify(TSCONFIG))
  for (const [path, content] of Object.entries(untracked)) put(root, path, content)
  for (const [path, content] of Object.entries(files)) put(root, path, content)

  git(root, 'init', '-q')
  if (Object.keys(files).length) git(root, 'add', '--', ...Object.keys(files))

  return {
    root,
    read: (path) => readFileSync(resolve(root, path), 'utf8'),
    write: (path, content) => put(root, path, content),
    exists: (path) => {
      try {
        readFileSync(resolve(root, path))
        return true
      } catch {
        return false
      }
    },
    run(...args) {
      return this.runIn({}, ...args)
    },
    runIn(env, ...args) {
      const result = spawnSync('node', ['scripts/guards/run.ts', ...args], {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, GITHUB_ACTIONS: '', ...env }
      })
      return { status: result.status, stdout: result.stdout, stderr: result.stderr }
    },
    evaluate(code) {
      const result = spawnSync('node', ['--input-type=module', '-e', code], {
        cwd: root,
        encoding: 'utf8'
      })
      if (result.status !== 0) throw new Error(result.stderr)
      return JSON.parse(result.stdout)
    },
    runCheck(name, method = 'run') {
      return this.evaluate(
        `import check from './scripts/guards/checks/${name}.ts'\nconsole.log(JSON.stringify(await check.${method}()))`
      )
    }
  }
}

export function lines(...rows) {
  return rows.join('\n')
}
