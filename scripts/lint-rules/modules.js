import { dirname, posix } from 'node:path'

const ENTRY_OWNING_MODULES = [
  'src/overlay',
  'src/layout-context',
  'src/components/dock',
  'src/composables/dock'
]

const ENTRY_FILE = /^index(\.[cm]?[jt]s)?$/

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

function moduleOf(path) {
  return ENTRY_OWNING_MODULES.find((root) => path === root || path.startsWith(`${root}/`)) ?? null
}

function isEntry(path, root) {
  if (path === root) return true
  return ENTRY_FILE.test(path.slice(root.length + 1))
}

const publicEntry = {
  meta: {
    docs: {
      description:
        'Code outside an entry-owning module imports it only through its index file, never a file inside it.'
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
        message: `${source.value} reaches inside ${root}. Import from ${root.replace(/^src/, '@')} (its index file) instead.`
      })
    }

    return {
      ImportDeclaration(node) {
        checkSource(node, node.source)
      },
      ImportExpression(node) {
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
