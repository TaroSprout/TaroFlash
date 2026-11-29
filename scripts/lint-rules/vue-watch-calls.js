const WATCH_APIS = new Set(['watch', 'watchEffect', 'watchPostEffect', 'watchSyncEffect'])

function importedName(specifier) {
  const imported = specifier.imported
  if (!imported) return null
  return imported.type === 'Identifier' ? imported.name : imported.value
}

function watchImports(node, locals, namespaces) {
  if (node.source.value !== 'vue' || node.importKind === 'type') return
  for (const specifier of node.specifiers) {
    if (specifier.type === 'ImportNamespaceSpecifier') {
      namespaces.add(specifier.local.name)
      continue
    }
    if (specifier.type !== 'ImportSpecifier' || specifier.importKind === 'type') continue
    const name = importedName(specifier)
    if (WATCH_APIS.has(name)) locals.set(specifier.local.name, name)
  }
}

function patternNames(pattern) {
  if (!pattern) return []
  if (pattern.type === 'Identifier') return [pattern.name]
  if (pattern.type === 'AssignmentPattern') return patternNames(pattern.left)
  if (pattern.type === 'RestElement') return patternNames(pattern.argument)
  if (pattern.type === 'TSParameterProperty') return patternNames(pattern.parameter)
  if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(patternNames)
  if (pattern.type === 'ObjectPattern') {
    return pattern.properties.flatMap((property) =>
      patternNames(property.type === 'RestElement' ? property : property.value)
    )
  }
  return []
}

function declaredNames(statement) {
  if (!statement) return []
  if (statement.type === 'VariableDeclaration') {
    return statement.declarations.flatMap((declarator) => patternNames(declarator.id))
  }
  if (statement.type === 'FunctionDeclaration' || statement.type === 'ClassDeclaration') {
    return statement.id ? [statement.id.name] : []
  }
  return []
}

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'])
const BLOCKS = new Set(['BlockStatement', 'StaticBlock'])
const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement'])

function bindsLocally(scope, name) {
  if (FUNCTIONS.has(scope.type)) {
    if (scope.type === 'FunctionExpression' && scope.id?.name === name) return true
    return scope.params.some((param) => patternNames(param).includes(name))
  }
  if (BLOCKS.has(scope.type))
    return scope.body.some((statement) => declaredNames(statement).includes(name))
  if (scope.type === 'SwitchCase') {
    return scope.consequent.some((statement) => declaredNames(statement).includes(name))
  }
  if (LOOPS.has(scope.type)) return declaredNames(scope.init ?? scope.left).includes(name)
  if (scope.type === 'CatchClause') return patternNames(scope.param).includes(name)
  return false
}

function isShadowed(node, name) {
  for (let scope = node.parent; scope && scope.type !== 'Program'; scope = scope.parent) {
    if (bindsLocally(scope, name)) return true
  }
  return false
}

function memberName(member) {
  if (!member.computed && member.property.type === 'Identifier') return member.property.name
  if (member.computed && member.property.type === 'Literal') return member.property.value
  return null
}

function resolveWatchApi(node, locals, namespaces) {
  const callee = node.callee.type === 'ChainExpression' ? node.callee.expression : node.callee
  if (callee.type === 'Identifier') {
    const api = locals.get(callee.name)
    return api && !isShadowed(node, callee.name) ? api : null
  }
  if (callee.type !== 'MemberExpression' || callee.object.type !== 'Identifier') return null
  const namespace = callee.object.name
  if (!namespaces.has(namespace) || isShadowed(node, namespace)) return null
  const api = memberName(callee)
  return WATCH_APIS.has(api) ? api : null
}

export function trackWatchCalls(onCall) {
  const locals = new Map()
  const namespaces = new Set()
  const calls = []

  return {
    ImportDeclaration(node) {
      watchImports(node, locals, namespaces)
    },
    CallExpression(node) {
      calls.push(node)
    },
    'Program:exit'() {
      for (const node of calls) {
        const api = resolveWatchApi(node, locals, namespaces)
        if (api) onCall(node, api)
      }
    }
  }
}
