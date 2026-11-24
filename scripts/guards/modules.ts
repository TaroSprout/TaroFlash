import { dirname, posix } from 'node:path'
import { trackedFiles } from './files.ts'

const MODULE_PARENTS = [
  'shared',
  'supabase/functions',
  'src/api',
  'src/stores',
  'src/views',
  'src/composables'
]
const SINGLE_MODULES = ['src/layout-context']
const TEST_SUITES = ['tests/unit/', 'tests/integration/', 'tests/browser/']
const UNPREFIXED_TEST_AREAS = ['shared/', 'supabase/']

export const ENTRY = 'index.ts'
export const DECLARATION = 'public-api.txt'
export const SOURCE = /\.(ts|tsx|mts|cts|js|mjs|cjs|vue)$/

function rootOf(file: string): string | null {
  const single = SINGLE_MODULES.find((root) => file.startsWith(`${root}/`))
  if (single) return single
  const parent = MODULE_PARENTS.find((candidate) => file.startsWith(`${candidate}/`))
  if (!parent) return null
  const rest = file.slice(parent.length + 1).split('/')
  return rest.length > 1 ? `${parent}/${rest[0]}` : null
}

export function moduleRoots(files: string[] = trackedFiles()): string[] {
  const roots = new Set<string>()
  for (const file of files) {
    const root = rootOf(file)
    if (root) roots.add(root)
  }
  return [...roots].sort()
}

export function moduleContaining(path: string, roots: string[]): string | null {
  return roots.find((root) => path === root || path.startsWith(`${root}/`)) ?? null
}

function testSubject(file: string): string | null {
  const suite = TEST_SUITES.find((prefix) => file.startsWith(prefix))
  if (!suite) return null
  const rest = file.slice(suite.length)
  if (UNPREFIXED_TEST_AREAS.some((area) => rest.startsWith(area))) return rest
  return `src/${rest}`
}

export function ownerOf(file: string, roots: string[]): string | null {
  return moduleContaining(testSubject(file) ?? file, roots)
}

export function resolveSpecifier(specifier: string, importer: string): string | null {
  if (specifier.startsWith('@/')) return posix.join('src', specifier.slice(2))
  if (specifier.startsWith('@shared/')) return posix.join('shared', specifier.slice(8))
  if (specifier.startsWith('.')) return posix.normalize(posix.join(dirname(importer), specifier))
  return null
}

export function isEntryPath(path: string, root: string): boolean {
  return (
    path === root ||
    path === `${root}/index` ||
    /^index\.[cm]?[jt]s$/.test(path.slice(root.length + 1))
  )
}
