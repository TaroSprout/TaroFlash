import { dirname, posix } from 'node:path'

const MODULE_TOPS = new Set(['api', 'components', 'composables', 'views'])

const KIT_FOLDERS = new Set(['components/ui-kit', 'components/layout-kit'])

const EXCLUDED_MODULES = new Set(['src/components/overlay', 'src/composables/overlay'])

const ENTRY_FILE = /^index(\.([cm]?[jt]s|vue))?$/

function repoRelative(filename) {
  const at = filename.indexOf('/src/')
  if (at === -1) return null
  return filename.slice(at + 1)
}

function resolveSpecifier(specifier, importerPath) {
  if (specifier.startsWith('@/')) return posix.join('src', specifier.slice(2))
  if (specifier.startsWith('.')) return posix.join(dirname(importerPath), specifier)
  return null
}

function isFolderName(segment) {
  return segment !== undefined && !segment.includes('.')
}

function moduleRoot(segments) {
  const [, top, sub] = segments
  if (!MODULE_TOPS.has(top) || !isFolderName(sub)) return null
  if (!KIT_FOLDERS.has(`${top}/${sub}`)) return `src/${top}/${sub}`
  return isFolderName(segments[3]) ? `src/${top}/${sub}/${segments[3]}` : null
}

export function moduleOf(path) {
  const segments = path.split('/')
  if (segments[0] !== 'src') return null
  const root = moduleRoot(segments)
  return root === null || EXCLUDED_MODULES.has(root) ? null : root
}

export function isEntryFile(name) {
  return ENTRY_FILE.test(name)
}

function isEntry(path, root) {
  if (path === root) return true
  return isEntryFile(path.slice(root.length + 1))
}

const publicEntry = {
  meta: {
    docs: {
      description:
        'Code outside a module imports it only through its index file, never a file inside it.'
    }
  },
  create(context) {
    const importerPath = repoRelative(context.filename)
    if (importerPath === null) return {}

    function checkSource(node, source) {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') return
      const target = resolveSpecifier(source.value, importerPath)
      if (target === null) return
      const root = moduleOf(target)
      if (root === null || moduleOf(importerPath) === root || isEntry(target, root)) return
      context.report({
        node,
        message: `${source.value} reaches inside ${root}, coupling to internals it is free to move. Import from ${root.replace(/^src/, '@')} (its index file) instead.`
      })
    }

    return {
      ImportDeclaration(node) {
        checkSource(node, node.source)
      },
      ExportNamedDeclaration(node) {
        if (node.source) checkSource(node, node.source)
      },
      ExportAllDeclaration(node) {
        checkSource(node, node.source)
      }
    }
  }
}

export default {
  meta: { name: 'modules' },
  rules: {
    'public-entry': publicEntry
  }
}
