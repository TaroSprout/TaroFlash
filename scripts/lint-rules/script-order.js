const SCRIPT_GROUPS = [
  'imports',
  'types',
  'defines',
  'composables and state',
  'computed',
  'lifecycle',
  'functions',
  'watchers'
]
const [IMPORTS, TYPES, DEFINES, SETUP, COMPUTED, LIFECYCLE, FUNCTIONS, WATCHERS] =
  SCRIPT_GROUPS.keys()

const LIFECYCLE_HOOKS = new Set([
  'onBeforeMount',
  'onMounted',
  'onBeforeUpdate',
  'onUpdated',
  'onBeforeUnmount',
  'onUnmounted',
  'onActivated',
  'onDeactivated',
  'onErrorCaptured',
  'onServerPrefetch',
  'onScopeDispose'
])
const WATCHERS_CALLS = new Set(['watch', 'watchEffect', 'watchPostEffect', 'watchSyncEffect'])
const STATE_CALLS = new Set([
  'ref',
  'reactive',
  'shallowRef',
  'shallowReactive',
  'inject',
  'provide'
])
const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression'])

function calleeNameOf(expression) {
  const call = expression?.type === 'AwaitExpression' ? expression.argument : expression
  if (call?.type !== 'CallExpression' || call.callee.type !== 'Identifier') return null
  return call.callee.name
}

function groupOfCall(name) {
  if (name === 'withDefaults' || /^define[A-Z]/.test(name)) return DEFINES
  if (name === 'computed') return COMPUTED
  if (LIFECYCLE_HOOKS.has(name)) return LIFECYCLE
  if (WATCHERS_CALLS.has(name)) return WATCHERS
  if (STATE_CALLS.has(name) || /^use[A-Z]/.test(name)) return SETUP
  return null
}

function groupOfStatement(statement, { subscriptions = false, computedNames = new Set() } = {}) {
  const node =
    statement.type.startsWith('Export') && statement.declaration ? statement.declaration : statement

  if (node.type === 'ImportDeclaration') return IMPORTS
  if (node.type === 'TSTypeAliasDeclaration' || node.type === 'TSInterfaceDeclaration') return TYPES
  if (node.type === 'FunctionDeclaration') return FUNCTIONS

  if (node.type === 'ExpressionStatement') {
    if (feedsOnComputed(node.expression, computedNames)) return COMPUTED

    const name = calleeNameOf(node.expression)
    return name ? groupOfCall(name) : null
  }

  if (node.type !== 'VariableDeclaration' || node.declarations.length !== 1) return null

  const init = node.declarations[0].init
  if (FUNCTION_TYPES.has(init?.type)) return FUNCTIONS

  if (subscriptions && isSubscription(init)) return LIFECYCLE
  if (feedsOnComputed(init, computedNames)) return COMPUTED

  const name = calleeNameOf(init)
  return name ? groupOfCall(name) : null
}

function isSubscription(expression) {
  return (
    expression?.type === 'CallExpression' &&
    expression.callee.type === 'MemberExpression' &&
    !expression.callee.computed &&
    expression.callee.property.name === 'on'
  )
}

function feedsOnComputed(expression, computedNames) {
  const name = calleeNameOf(expression)
  if (name !== 'provide' && !COMPOSABLE_NAME.test(name ?? '')) return false

  const call = expression.type === 'AwaitExpression' ? expression.argument : expression
  return call.arguments.some((argument) => referencesAny(argument, computedNames))
}

function isNameSlot(node, key) {
  if (node.computed) return false
  if (node.type === 'MemberExpression') return key === 'property'
  return node.type === 'Property' && key === 'key'
}

function childNodesOf(node) {
  return Object.entries(node)
    .filter(([key]) => key !== 'parent' && !isNameSlot(node, key))
    .flatMap(([, value]) => (Array.isArray(value) ? value : [value]))
    .filter((value) => typeof value?.type === 'string')
}

function referencesAny(node, names) {
  if (node.type === 'Identifier') return names.has(node.name)

  return childNodesOf(node).some((child) => referencesAny(child, names))
}

function computedNamesOf(statements) {
  const names = new Set()

  for (const statement of statements) {
    const node = declarationOf(statement)
    if (node.type !== 'VariableDeclaration' || node.declarations.length !== 1) continue

    const [declarator] = node.declarations
    if (declarator.id.type === 'Identifier' && calleeNameOf(declarator.init) === 'computed') {
      names.add(declarator.id.name)
    }
  }

  return names
}

function checkScriptOrder(context, statements, options) {
  const groupOptions = { ...options, computedNames: computedNamesOf(statements) }
  let highest = IMPORTS

  for (const statement of statements) {
    if (options?.skipReturn && statement.type === 'ReturnStatement') continue

    const group = groupOfStatement(statement, groupOptions)
    if (group === null) continue

    if (group >= highest) {
      highest = group
      continue
    }

    context.report({
      node: statement,
      message: `This ${SCRIPT_GROUPS[group]} statement sits below ${SCRIPT_GROUPS[highest]}. Move it up into its group so every script reads in one fixed order: ${SCRIPT_GROUPS.join(', ')}.`
    })
  }
}

const COMPOSABLE_NAME = /^use[A-Z]/

function functionBodyOf(node) {
  if (!node || !FUNCTION_TYPES.has(node.type) || node.body.type !== 'BlockStatement') return null
  return node.body.body
}

function declarationOf(statement) {
  return statement.type.startsWith('Export') && statement.declaration
    ? statement.declaration
    : statement
}

function composableBodyOf(node) {
  if (node.type === 'FunctionDeclaration') {
    return COMPOSABLE_NAME.test(node.id?.name ?? '') ? node.body.body : null
  }

  if (node.type !== 'VariableDeclaration') return null

  const declarator = node.declarations.find(
    ({ id }) => id.type === 'Identifier' && COMPOSABLE_NAME.test(id.name)
  )
  return functionBodyOf(declarator?.init)
}

function composableBodies(statements) {
  return statements.map((statement) => composableBodyOf(declarationOf(statement))).filter(Boolean)
}

export const vueScriptOrder = {
  meta: {
    docs: {
      description:
        'In a Vue script, Pinia setup store, or composable, top-level statements follow the fixed group order: imports, types, defines, composables and state, computed, lifecycle, functions, watchers.'
    }
  },
  create(context) {
    if (context.filename.endsWith('.vue')) {
      return {
        Program(program) {
          checkScriptOrder(context, program.body)
        }
      }
    }

    const bodyOptions = { skipReturn: true, subscriptions: true }

    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'defineStore') return

        const body = functionBodyOf(node.arguments[1])
        if (body) checkScriptOrder(context, body, bodyOptions)
      },
      Program(program) {
        for (const body of composableBodies(program.body)) {
          checkScriptOrder(context, body, bodyOptions)
        }
      }
    }
  }
}
