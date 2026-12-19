import { dirname, posix } from 'node:path'

const MODULE_TOPS = new Set(['api', 'components', 'composables', 'data', 'stores', 'views'])

const ROOT_MODULES = new Set(['overlay', 'layout-context', 'sync'])

const KIT_FOLDERS = new Set(['components/ui-kit', 'components/layout-kit'])

const ENTRY_FILE = /^index(\.([cm]?[jt]s|vue))?$/

function repoRelative(filename) {
  const at = filename.indexOf('/src/')
  if (at === -1) return null
  return filename.slice(at + 1)
}

export function resolveSpecifier(specifier, importerPath) {
  if (specifier.startsWith('@/')) return posix.join('src', specifier.slice(2))
  if (specifier.startsWith('.')) return posix.join(dirname(importerPath), specifier)
  return null
}

function isFolderName(segment) {
  return segment !== undefined && !segment.includes('.')
}

function moduleRoot(segments) {
  const [, top, sub] = segments
  if (ROOT_MODULES.has(top)) return `src/${top}`
  if (!MODULE_TOPS.has(top) || !isFolderName(sub)) return null
  if (!KIT_FOLDERS.has(`${top}/${sub}`)) return `src/${top}/${sub}`
  return isFolderName(segments[3]) ? `src/${top}/${sub}/${segments[3]}` : null
}

export function moduleOf(path) {
  const segments = path.split('/')
  if (segments[0] !== 'src') return null
  return moduleRoot(segments)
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

const MAX_EXPORTS = 10

const TYPE_DECLARATIONS = new Set([
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'TSDeclareFunction',
  'TSModuleDeclaration'
])

function boundNames(pattern) {
  if (!pattern) return []
  if (pattern.type === 'Identifier') return [pattern]
  if (pattern.type === 'AssignmentPattern') return boundNames(pattern.left)
  if (pattern.type === 'RestElement') return boundNames(pattern.argument)
  if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(boundNames)
  if (pattern.type === 'ObjectPattern') {
    return pattern.properties.flatMap((property) =>
      boundNames(property.type === 'Property' ? property.value : property)
    )
  }
  return []
}

function exportedValues(node) {
  if (node.type === 'ExportDefaultDeclaration') return [node]
  if (node.source || node.exportKind === 'type') return []
  const declaration = node.declaration
  if (declaration?.type === 'VariableDeclaration') {
    return declaration.declarations.flatMap((declarator) => boundNames(declarator.id))
  }
  if (declaration) return TYPE_DECLARATIONS.has(declaration.type) ? [] : [declaration]
  return node.specifiers.filter((specifier) => specifier.exportKind !== 'type')
}

function isReexportedImport(node, imported) {
  return node.type === 'ExportSpecifier' && imported.has(node.local.name)
}

const maxExports = {
  meta: {
    docs: {
      description: `A file exports at most ${MAX_EXPORTS} values it defines itself; re-exports and types do not count.`
    }
  },
  create(context) {
    const exported = []
    const imported = new Set()

    function collect(node) {
      exported.push(...exportedValues(node))
    }

    return {
      ImportDeclaration(node) {
        for (const specifier of node.specifiers) imported.add(specifier.local.name)
      },
      ExportNamedDeclaration: collect,
      ExportDefaultDeclaration: collect,
      'Program:exit'() {
        const defined = exported.filter((node) => !isReexportedImport(node, imported))
        for (const node of defined.slice(MAX_EXPORTS)) {
          context.report({
            node,
            message: `This file exports more than ${MAX_EXPORTS} values, so it is several modules sharing one name. Split it by responsibility into files that each own one job.`
          })
        }
      }
    }
  }
}

export default {
  meta: { name: 'modules' },
  rules: {
    'max-exports': maxExports,
    'public-entry': publicEntry
  }
}
