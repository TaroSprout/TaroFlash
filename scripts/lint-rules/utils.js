import { relative, sep } from 'node:path'

const REACTIVE_PACKAGES = new Set(['vue', 'pinia'])

function isTypeOnly(node) {
  if (node.importKind === 'type' || node.exportKind === 'type') return true
  const specifiers = node.specifiers ?? []
  if (specifiers.length === 0) return false
  return specifiers.every((specifier) => {
    return specifier.importKind === 'type' || specifier.exportKind === 'type'
  })
}

function staticSource(source) {
  if (source?.type === 'Literal' && typeof source.value === 'string') return source.value
  if (source?.type === 'TemplateLiteral' && source.expressions.length === 0) {
    return source.quasis[0].value.cooked
  }
  return null
}

function inShared(context) {
  const path = relative(context.cwd ?? process.cwd(), context.filename)

  return path.split(sep)[0] === 'shared'
}

function message(source, shared) {
  if (shared) {
    return `shared/ runs in both the app and Deno edge functions, so it can't hold Vue or Pinia state and imports only types from '${source}'. Keep the reactive piece in src/composables/.`
  }

  return `src/utils/ holds no reactive state or lifecycle, so it imports only types from '${source}'. Move the reactive piece to src/composables/.`
}

const noReactiveState = {
  meta: {
    docs: {
      description:
        "Utils import only types from 'vue' and 'pinia', keeping refs, lifecycle, scopes and provide/inject in src/composables/."
    }
  },
  create(context) {
    if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(context.filename)) return {}
    const shared = inShared(context)

    function check(node, source) {
      const name = staticSource(source)
      if (!REACTIVE_PACKAGES.has(name)) return
      if (node.type !== 'ImportExpression' && isTypeOnly(node)) return
      context.report({ node, message: message(name, shared) })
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
  meta: { name: 'utils' },
  rules: {
    'no-reactive-state': noReactiveState
  }
}
