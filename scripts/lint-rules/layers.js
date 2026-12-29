import { dirname, resolve } from 'node:path'

const RANKS = {
  types: 0,
  config: 0,
  i18n: 0,
  locales: 0,
  utils: 1,
  platform: 2,
  api: 3,
  'supabase-client': 3,
  sfx: 4,
  sync: 4,
  stores: 5,
  'layout-context': 6,
  overlay: 7,
  composables: 8,
  'components/ui-kit': 9,
  'components/layout-kit': 10,
  'components/*': 11,
  'views/*': 12,
  modals: 13
}

const GAME = 'game'
const GAME_SESSION = 'game/session'

const SHARED_COMPONENTS = new Set(['components/ui-kit', 'components/layout-kit'])
const CHECK_TYPE_ONLY_IMPORTS = true
const SRC_MARKER = '/src/'

function toSrcPath(filename) {
  const index = filename.indexOf(SRC_MARKER)
  if (index === -1) return null
  return filename.slice(index + SRC_MARKER.length)
}

function moduleOf(srcPath) {
  const parts = srcPath.split('/')
  const top = parts[0].replace(/\.[^.]+$/, '')
  if (top === 'components' || top === 'views') {
    if (parts.length < 2) return null
    return `${top}/${parts[1].replace(/\.[^.]+$/, '')}`
  }
  if (top === GAME && parts[1] === 'session') return GAME_SESSION
  return top
}

function rankOf(moduleName) {
  if (moduleName in RANKS) return RANKS[moduleName]
  if (moduleName.startsWith('components/')) return RANKS['components/*']
  if (moduleName.startsWith('views/')) return RANKS['views/*']
  return null
}

function resolveSource(filename, source) {
  const srcRoot = filename.slice(0, filename.indexOf(SRC_MARKER) + SRC_MARKER.length)
  if (source.startsWith('@/')) return toSrcPath(resolve(srcRoot, source.slice(2)) + '')
  if (source.startsWith('.')) return toSrcPath(resolve(dirname(filename), source))
  return null
}

function isOldScreenLayer(moduleName) {
  return (
    moduleName === 'overlay' ||
    moduleName === 'modals' ||
    moduleName.startsWith('components/') ||
    moduleName.startsWith('views/')
  )
}

function isGame(moduleName) {
  return moduleName === GAME || moduleName === GAME_SESSION
}

function violationOf(from, to) {
  if (from === to) return null
  if (from === GAME_SESSION && to === GAME) return 'the screens that show it'
  if (isGame(from)) return isOldScreenLayer(to) ? 'old app screens' : null
  if (isGame(to)) return rankOf(from) === null ? null : 'the game'

  const fromRank = rankOf(from)
  const toRank = rankOf(to)
  if (fromRank === null || toRank === null) return null
  if (from.startsWith('views/') && to.startsWith('views/')) return 'sibling pages'
  if (
    from.startsWith('components/') &&
    to.startsWith('components/') &&
    !from.startsWith('components/ui-kit') &&
    !from.startsWith('components/layout-kit') &&
    !SHARED_COMPONENTS.has(to)
  ) {
    return 'sibling feature components'
  }
  if (toRank > fromRank) return 'higher layer'
  return null
}

function isTypeOnly(node) {
  return node.importKind === 'type' || node.exportKind === 'type'
}

const oneWay = {
  meta: {
    docs: {
      description:
        'A module imports only from its own layer or a lower one, and never from a sibling page or feature.'
    }
  },
  create(context) {
    const filename = context.filename
    if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(filename)) return {}
    const fromSrc = toSrcPath(filename)
    if (fromSrc === null) return {}
    const fromModule = moduleOf(fromSrc)
    if (fromModule === null) return {}

    function check(node, source) {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') return
      if (!CHECK_TYPE_ONLY_IMPORTS && isTypeOnly(node)) return
      const targetSrc = resolveSource(filename, source.value)
      if (targetSrc === null) return
      const toModule = moduleOf(targetSrc)
      if (toModule === null) return
      const kind = violationOf(fromModule, toModule)
      if (kind === null) return
      context.report({
        node,
        message: `${fromModule} must not import ${toModule} (${kind}). Imports flow from higher layers down; move the shared piece to a lower layer instead.`
      })
    }

    return {
      ImportDeclaration(node) {
        check(node, node.source)
      },
      ImportExpression(node) {
        check(node, node.source)
      },
      ExportNamedDeclaration(node) {
        if (node.source) check(node, node.source)
      },
      ExportAllDeclaration(node) {
        check(node, node.source)
      }
    }
  }
}

export default {
  meta: { name: 'layers' },
  rules: {
    'one-way': oneWay
  }
}
