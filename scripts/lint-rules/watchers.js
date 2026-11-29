const WATCH_APIS = new Set(['watch', 'watchEffect', 'watchPostEffect', 'watchSyncEffect'])

const HELPER_FILES = [
  '/src/composables/ui/element-binding.ts',
  '/src/composables/query-error-notice.ts'
]

const EMIT_NAMES = new Set(['emit', 'emits'])
const ERROR_NAME = /error|message/i
const CLEAR_CALL = /^clear/

function isTestFile(filename) {
  return /\.(test|spec)\.[cm]?[jt]sx?$/.test(filename)
}

function isHelperFile(filename) {
  return HELPER_FILES.some((suffix) => filename.endsWith(suffix))
}

function importedName(specifier) {
  const imported = specifier.imported
  if (!imported) return null
  return imported.type === 'Identifier' ? imported.name : imported.value
}

function watchImports(node, locals) {
  if (node.source.value !== 'vue' || node.importKind === 'type') return
  for (const specifier of node.specifiers) {
    if (specifier.type !== 'ImportSpecifier' || specifier.importKind === 'type') continue
    const name = importedName(specifier)
    if (WATCH_APIS.has(name)) locals.set(specifier.local.name, name)
  }
}

function trackWatchCalls(onCall) {
  const locals = new Map()

  return {
    ImportDeclaration(node) {
      watchImports(node, locals)
    },
    CallExpression(node) {
      if (node.callee.type !== 'Identifier') return
      const api = locals.get(node.callee.name)
      if (api) onCall(node, api)
    }
  }
}

function watchCallback(node, api) {
  if (api !== 'watch') return null
  const callback = node.arguments[1]
  if (!callback) return null
  if (callback.type !== 'ArrowFunctionExpression' && callback.type !== 'FunctionExpression') {
    return null
  }
  return callback
}

function bodyStatements(callback) {
  if (callback.body.type !== 'BlockStatement') {
    return [{ type: 'ExpressionStatement', expression: callback.body }]
  }
  return callback.body.body
}

function unwrap(expression) {
  if (expression?.type === 'ChainExpression') return expression.expression
  return expression
}

function paramNames(callback) {
  return callback.params.map((param) => (param.type === 'Identifier' ? param.name : null))
}

function mentions(node, name, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return false
  seen.add(node)
  if (node.type === 'Identifier') return node.name === name
  return Object.entries(node).some(([key, value]) => {
    if (key === 'parent') return false
    if (Array.isArray(value)) return value.some((child) => mentions(child, name, seen))
    return mentions(value, name, seen)
  })
}

function everyGuarded(statements, test) {
  if (statements.length === 0) return false
  return statements.every((statement) => {
    if (statement.type === 'IfStatement') {
      const branches = [statement.consequent, statement.alternate].filter(Boolean)
      return branches.every((branch) => {
        const inner = branch.type === 'BlockStatement' ? branch.body : [branch]
        return everyGuarded(inner, test)
      })
    }
    if (statement.type === 'ReturnStatement' && !statement.argument) return true
    if (statement.type !== 'ExpressionStatement') return false
    return test(unwrap(statement.expression))
  })
}

function isAssignFrom(expression, value) {
  if (expression?.type !== 'AssignmentExpression' || expression.operator !== '=') return false
  if (expression.left.type !== 'MemberExpression') return false
  return value !== null && mentions(expression.right, value)
}

function isEmit(expression) {
  if (expression?.type !== 'CallExpression') return false
  const callee = expression.callee
  return callee.type === 'Identifier' && EMIT_NAMES.has(callee.name)
}

function isEmptyValue(node) {
  if (node.type === 'Identifier') return node.name === 'undefined'
  if (node.type === 'Literal') return node.value === '' || node.value === null
  if (node.type === 'ObjectExpression') return node.properties.length === 0
  if (node.type === 'ArrayExpression') return node.elements.length === 0
  return false
}

function chainNames(node) {
  if (node.type === 'Identifier') return [node.name]
  if (node.type !== 'MemberExpression') return []
  const property = !node.computed && node.property.type === 'Identifier' ? [node.property.name] : []
  return [...chainNames(node.object), ...property]
}

function isErrorTarget(left) {
  if (left.type !== 'MemberExpression') return false
  return chainNames(left).some((name) => ERROR_NAME.test(name))
}

function isClear(expression) {
  if (expression?.type === 'CallExpression') {
    return expression.callee.type === 'Identifier' && CLEAR_CALL.test(expression.callee.name)
  }
  if (expression?.type !== 'AssignmentExpression' || expression.operator !== '=') return false
  return isErrorTarget(expression.left) && isEmptyValue(expression.right)
}

const COMPARISONS = new Set(['===', '!==', '==', '!=', '<', '>', '<=', '>='])

function testsOf(node, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return []
  seen.add(node)
  const own = []
  if (node.type === 'IfStatement' || node.type === 'ConditionalExpression') own.push(node.test)
  if (node.type === 'LogicalExpression') own.push(node)
  if (node.type === 'BinaryExpression' && COMPARISONS.has(node.operator)) own.push(node)
  const nested = Object.entries(node).flatMap(([key, value]) => {
    if (key === 'parent') return []
    if (Array.isArray(value)) return value.flatMap((child) => testsOf(child, seen))
    return testsOf(value, seen)
  })
  return [...own, ...nested]
}

function isTransition(callback) {
  const [current, previous] = paramNames(callback)
  if (!current || !previous || current.startsWith('_') || previous.startsWith('_')) return false
  if (!mentions(callback.body, current)) return false
  return testsOf(callback.body).some((test) => mentions(test, previous))
}

function watchRule(description, create) {
  return {
    meta: { docs: { description } },
    create(context) {
      if (isTestFile(context.filename)) return {}
      return create(context)
    }
  }
}

function callbackRule(description, message, matches) {
  return watchRule(description, (context) =>
    trackWatchCalls((node, api) => {
      const callback = watchCallback(node, api)
      if (callback && matches(callback)) context.report({ node, message })
    })
  )
}

const noWatch = watchRule(
  'Watchers are a last resort: watch and watchEffect live only in the helpers that own the one legitimate watch.',
  (context) => {
    if (isHelperFile(context.filename)) return {}
    return trackWatchCalls((node, api) => {
      context.report({
        node,
        message: `${api}() hides control flow as a side effect reacting to state, so new watchers are banned outside the watcher helpers. Use a computed or writable computed, an event handler, a :key remount, query options, or useEventListener / useElementBinding / useQueryErrorNotice instead.`
      })
    })
  }
)

const noWatchToAssign = callbackRule(
  'A watch callback does not only copy its new value into another ref or reactive field.',
  'This watch only copies its new value into another field, so the two drift apart between flushes. Derive it with a computed or writable computed, or remount with :key when it seeds local state.',
  (callback) => {
    const [value] = paramNames(callback)
    return everyGuarded(bodyStatements(callback), (expression) => isAssignFrom(expression, value))
  }
)

const noWatchToEmit = callbackRule(
  'A watch callback does not only (conditionally) emit an event.',
  'This watch only re-announces a state change as an event, a frame after it happened. Emit from the handler that sets the state instead.',
  (callback) => everyGuarded(bodyStatements(callback), isEmit)
)

const noWatchClearError = callbackRule(
  'A watch callback does not only clear an error or message.',
  'This watch only clears an error when its input changes, hiding the reset from the code that edits the input. Clear the error in the input handler instead.',
  (callback) => everyGuarded(bodyStatements(callback), isClear)
)

const noWatchTransition = callbackRule(
  'A watch callback does not compare its current and previous values to detect a transition.',
  'This watch reconstructs a transition by comparing current and previous values, which the source already knew when it changed. Expose an event or callback from the source and react there instead.',
  isTransition
)

export default {
  meta: { name: 'watchers' },
  rules: {
    'no-watch': noWatch,
    'no-watch-to-assign': noWatchToAssign,
    'no-watch-to-emit': noWatchToEmit,
    'no-watch-clear-error': noWatchClearError,
    'no-watch-transition': noWatchTransition
  }
}
