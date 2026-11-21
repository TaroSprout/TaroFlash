/**
 * Oxlint rule `code-shape/vue-script-order`: the fixed group order of a Vue script, a Pinia
 * setup store, and a composable. Registered by code-shape.js.
 */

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

/** The called name of `name(...)`, looking through `await`, or null when the expression is not a plain call. */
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

/** Which `<script setup>` group a top-level statement belongs to, or null when it does not name its own group. */
function groupOfStatement(statement, { subscriptions = false, computedNames = new Set() } = {}) {
  const node =
    statement.type.startsWith('Export') && statement.declaration ? statement.declaration : statement

  if (node.type === 'ImportDeclaration') return IMPORTS
  if (node.type === 'TSTypeAliasDeclaration' || node.type === 'TSInterfaceDeclaration') return TYPES
  if (node.type === 'FunctionDeclaration') return FUNCTIONS

  if (node.type === 'ExpressionStatement') {
    if (providesComputed(node.expression, computedNames)) return COMPUTED

    const name = calleeNameOf(node.expression)
    return name ? groupOfCall(name) : null
  }

  if (node.type !== 'VariableDeclaration' || node.declarations.length !== 1) return null

  const init = node.declarations[0].init
  if (FUNCTION_TYPES.has(init?.type)) return FUNCTIONS

  if (subscriptions && isSubscription(init)) return LIFECYCLE

  const name = calleeNameOf(init)
  return name ? groupOfCall(name) : null
}

/** Whether the expression is `target.on(...)`, a subscription whose return value is its unsubscribe handle. */
function isSubscription(expression) {
  return (
    expression?.type === 'CallExpression' &&
    expression.callee.type === 'MemberExpression' &&
    !expression.callee.computed &&
    expression.callee.property.name === 'on'
  )
}

function providesComputed(expression, computedNames) {
  if (calleeNameOf(expression) !== 'provide') return false

  const value = expression.arguments[1]
  return value?.type === 'Identifier' && computedNames.has(value.name)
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
      message: `This ${SCRIPT_GROUPS[group]} statement sits below ${SCRIPT_GROUPS[highest]}; keep the script groups in order: ${SCRIPT_GROUPS.join(', ')}.`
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

/** The statement lists of the top-level functions named `useX`. */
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
