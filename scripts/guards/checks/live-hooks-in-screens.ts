import { existsSync, statSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import { lineOf, readRepoFile, REPO_ROOT, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'
import { isEntryFile, moduleOf, resolveSpecifier } from '../../lint-rules/modules.js'

const REGISTRIES = ['src/router/index.ts', 'src/modals/index.ts']

const LIVE_HOOK = /export\s+const\s+(\w+)\s*=\s*live\(/g
const DYNAMIC_LOAD = /import\(\s*'([^']+)'\s*\)(?:\.then\(\s*\(?(\w+)\)?\s*=>\s*\2\.(\w+)\s*\))?/g
const NAMED_IMPORT = /import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g
const NAMED_LINK = /(?:import|export)\s+(?:type\s+)?\{([^}]*)\}\s*from\s*'([^']+)'/g
const WHOLE_MODULE = /(?:import|export)\s*\*\s*(?:as\s+\w+\s+)?from\s*'([^']+)'/g
const NAMESPACE_EXPORT = /\*\s*as\s/
const BARREL_EXPORT = /export\s*\{([^}]*)\}\s*from\s*'([^']+)'/g

type Binding = { imported: string; local: string }

type Resolved = { file: string } | { registry: string; error: string }

function bindings(list: string): Binding[] {
  return list
    .split(',')
    .map((part) => part.trim().replace(/^type\s+/, ''))
    .filter(Boolean)
    .map((part) => {
      const [imported, local = imported] = part.split(/\s+as\s+/)
      return { imported, local }
    })
}

function isFile(path: string): boolean {
  const full = resolve(REPO_ROOT, path)
  return existsSync(full) && statSync(full).isFile()
}

function moduleFile(path: string | null): string | null {
  if (!path) return null
  const candidates = [path, `${path}.ts`, `${path}/index.ts`]
  return candidates.find((candidate) => isFile(candidate)) ?? null
}

function barrelTarget(barrel: string, name: string): string | null {
  const text = readRepoFile(barrel)
  for (const [, list, specifier] of text.matchAll(BARREL_EXPORT)) {
    const named = bindings(list).find(({ local }) => local === name)
    if (named?.imported === 'default') return posix.join(posix.dirname(barrel), specifier)
  }
  return null
}

function resolveScreen(registry: string, specifier: string, name: string | undefined): Resolved {
  const path = resolveSpecifier(specifier, registry)
  if (path?.endsWith('.vue')) return { file: path }

  const barrel = moduleFile(path)
  const target = barrel && name && barrelTarget(barrel, name)
  if (target) return { file: target }

  return {
    registry,
    error: `${registry} loads ${specifier}${name ? ` → ${name}` : ''}, which this check cannot resolve to a .vue file`
  }
}

function staticScreens(registry: string, text: string): [string, string][] {
  const loads: [string, string][] = []
  for (const [, list, specifier] of text.matchAll(NAMED_IMPORT)) {
    const used = bindings(list).filter(({ local }) =>
      new RegExp(`component:\\s*${local}\\b`).test(text)
    )
    for (const { imported } of used) loads.push([specifier, imported])
  }
  return loads
}

function registryScreens(registry: string): Resolved[] {
  const text = readRepoFile(registry)
  const dynamic = [...text.matchAll(DYNAMIC_LOAD)].map(
    ([, specifier, , name]) => [specifier, name] as const
  )
  const loads = [...dynamic, ...staticScreens(registry, text)]
  return loads.map(([specifier, name]) => resolveScreen(registry, specifier, name))
}

function liveHooks(files: string[]): Map<string, Set<string>> {
  const hooks = new Map<string, Set<string>>()
  for (const file of files.filter((name) => name.endsWith('.ts'))) {
    const names = [...readRepoFile(file).matchAll(LIVE_HOOK)].map(([, name]) => name)
    if (names.length) hooks.set(file, new Set(names))
  }
  return hooks
}

function isBarrel(file: string): boolean {
  const root = moduleOf(file)
  return root !== null && posix.dirname(file) === root && isEntryFile(posix.basename(file))
}

function isPassThrough(file: string, statement: string, target: string | null): boolean {
  if (!statement.startsWith('export') || !target || !isBarrel(file)) return false
  if (NAMESPACE_EXPORT.test(statement)) return false
  return moduleOf(target) === moduleOf(file)
}

function passedThrough(barrel: string, hooks: Map<string, Set<string>>): string[] {
  const text = readRepoFile(barrel)
  const hookFile = (specifier: string) => moduleFile(resolveSpecifier(specifier, barrel))
  const named = [...text.matchAll(BARREL_EXPORT)].flatMap(([statement, list, specifier]) => {
    const target = hookFile(specifier)
    const names = hooks.get(target ?? '')
    if (!names || !isPassThrough(barrel, statement, target)) return []
    return bindings(list).flatMap(({ imported, local }) => (names.has(imported) ? [local] : []))
  })
  const whole = [...text.matchAll(WHOLE_MODULE)].flatMap(([statement, specifier]) => {
    const target = hookFile(specifier)
    const names = hooks.get(target ?? '')
    return names && isPassThrough(barrel, statement, target) ? [...names] : []
  })
  return [...named, ...whole]
}

function addBarrelHooks(barrels: string[], hooks: Map<string, Set<string>>): boolean {
  let grew = false
  for (const barrel of barrels) {
    const known = hooks.get(barrel) ?? new Set<string>()
    const fresh = passedThrough(barrel, hooks).filter((name) => !known.has(name))
    if (!fresh.length) continue
    hooks.set(barrel, new Set([...known, ...fresh]))
    grew = true
  }
  return grew
}

function withBarrelHooks(files: string[], hooks: Map<string, Set<string>>) {
  const barrels = files.filter((file) => file.endsWith('.ts') && isBarrel(file))
  let grew = true
  while (grew) grew = addBarrelHooks(barrels, hooks)
  return hooks
}

function importViolations(file: string, hooks: Map<string, Set<string>>): Violation[] {
  const text = readRepoFile(file)
  const hookFile = (specifier: string) => moduleFile(resolveSpecifier(specifier, file))
  const named = [...text.matchAll(NAMED_LINK)].flatMap((match) => {
    if (isPassThrough(file, match[0], hookFile(match[2]))) return []
    const names = hooks.get(hookFile(match[2]) ?? '')
    const found = bindings(match[1]).filter(({ imported }) => names?.has(imported))
    return found.map(({ imported }) => ({ index: match.index, what: imported }))
  })
  const namespaced = [...text.matchAll(WHOLE_MODULE)]
    .filter((match) => !isPassThrough(file, match[0], hookFile(match[1])))
    .filter((match) => hooks.has(hookFile(match[1]) ?? ''))
    .map((match) => ({ index: match.index, what: `* from ${match[1]}` }))

  return [...named, ...namespaced].map(({ index, what }) => ({
    file,
    line: lineOf(text, index),
    message: `${file} imports live hook ${what} but is not a screen root. Read it in the route or modal component that src/router/index.ts or src/modals/index.ts loads, and pass the result down as props.`
  }))
}

function run(): Violation[] {
  const files = trackedFiles('src/**/*.ts', 'src/**/*.vue')
  const hooks = withBarrelHooks(files, liveHooks(files))
  const screens = REGISTRIES.flatMap(registryScreens)
  const unresolved = screens.flatMap((screen) =>
    'error' in screen ? [{ file: screen.registry, line: 1, message: screen.error }] : []
  )
  const roots = new Set(screens.flatMap((screen) => ('file' in screen ? [screen.file] : [])))
  const strays = files
    .filter((file) => !roots.has(file))
    .flatMap((file) => importViolations(file, hooks))

  return [...unresolved, ...strays]
}

const check: GuardCheck = {
  id: 'live-hooks-in-screens',
  description:
    'Only screen roots — the components src/router/index.ts and src/modals/index.ts load — import a live hook.',
  why: 'A live hook takes plain values and reads them once, so it stays correct only in a component that remounts whenever its inputs change, which is what a keyed route or a modal with fixed props does.',
  fix: 'Move the live hook call into the screen root that renders this component and pass the data down as props; never re-export the hook through another module or add the component to a registry only to pass this check.',
  run
}

export default check
