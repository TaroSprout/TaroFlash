/**
 * Oxlint rules for the mechanical parts of the code-shape rules: a blank line
 * around an early `return` or `throw` guard, so validation reads as its own phase.
 *
 * Wired up in vite.config.ts's `lint` block; runs on `vp lint` and `vp check`.
 */

/** An `if` with no `else` that leaves through `return` or `throw`, alone or as its block's last statement. */
function isGuard(node) {
  if (node?.type !== 'IfStatement' || node.alternate) return false
  const exit =
    node.consequent.type === 'BlockStatement' ? node.consequent.body.at(-1) : node.consequent
  return exit?.type === 'ReturnStatement' || exit?.type === 'ThrowStatement'
}

const LOOP_TYPES = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement'])

/** True for an `if` or `for` body of two or three lines, which stays one tight cluster with no blank line inside. */
function isTightBody(block, statements) {
  const parent = block.parent
  const isIfBody = parent?.type === 'IfStatement' && block !== parent.test
  const isLoopBody = LOOP_TYPES.has(parent?.type) && parent.body === block
  if (!isIfBody && !isLoopBody) return false

  const lines = statements.at(-1).loc.end.line - statements[0].loc.start.line + 1
  return lines >= 2 && lines <= 3
}

/** Where a statement's own text starts: its first leading comment on a line of its own, else the statement. */
function topOf(sourceCode, node, previous) {
  const own = sourceCode
    .getCommentsBefore(node)
    .find((comment) => comment.loc.start.line > previous.loc.end.line)
  return own ?? node
}

const blankLineAroundEarlyReturn = {
  meta: {
    fixable: 'whitespace',
    docs: {
      description:
        'An early return or throw guard has a blank line before it unless it opens its block, and after it when more statements follow.'
    }
  },
  create(context) {
    const sourceCode = context.sourceCode
    const text = sourceCode.text

    /** Reports a missing blank line between two neighbouring statements, fixed by an empty line above the later one's top. */
    function checkGap(previous, next, where) {
      const top = topOf(sourceCode, next, previous)
      if (top.loc.start.line === previous.loc.end.line) return

      const gap = text.slice(previous.range[1], top.range[0])
      if (/\n[ \t]*\r?\n/.test(gap)) return

      const lineStart = text.lastIndexOf('\n', top.range[0] - 1) + 1
      context.report({
        node: where === 'before' ? next : previous,
        message: `Put a blank line ${where} this early return, so the guard reads as its own phase.`,
        fix: (fixer) => fixer.insertTextBeforeRange([lineStart, lineStart], '\n')
      })
    }

    function checkList(statements, block) {
      if (statements.length < 2) return
      if (block && isTightBody(block, statements)) return

      statements.forEach((statement, i) => {
        if (!isGuard(statement)) return

        const previous = statements[i - 1]
        const next = statements[i + 1]
        // A run of guards is one validation phase: the blank lines go around the run, not between its guards.
        if (previous && !isGuard(previous)) checkGap(previous, statement, 'before')
        if (next && !isGuard(next)) checkGap(statement, next, 'after')
      })
    }

    return {
      Program(node) {
        checkList(node.body, null)
      },
      BlockStatement(node) {
        checkList(node.body, node)
      },
      StaticBlock(node) {
        checkList(node.body, null)
      },
      SwitchCase(node) {
        checkList(node.consequent, null)
      }
    }
  }
}

/** The calls an argument hands over directly: the argument itself, or a value written into an object or array literal passed as one. */
function* nestedCalls(node) {
  if (!node) return
  if (node.type === 'CallExpression' || node.type === 'NewExpression') yield node
  else if (node.type === 'SpreadElement') yield* nestedCalls(node.argument)
  else if (node.type === 'ObjectExpression') {
    for (const property of node.properties) {
      yield* nestedCalls(property.type === 'SpreadElement' ? property : property.value)
    }
  } else if (node.type === 'ArrayExpression') {
    for (const element of node.elements) yield* nestedCalls(element)
  }
}

const noNestedCallArgument = {
  meta: {
    docs: {
      description:
        'A call or `new` does not take another call or `new` as an argument, directly or as a value inside an object or array literal argument; name the inner result first.'
    }
  },
  create(context) {
    function check(node) {
      for (const argument of node.arguments) {
        for (const inner of nestedCalls(argument)) {
          context.report({
            node: inner,
            message:
              "Assign this nested call to a named local before passing it, instead of calling it inside another call's argument list."
          })
        }
      }
    }

    return { CallExpression: check, NewExpression: check }
  }
}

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
  'onServerPrefetch'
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
function groupOfStatement(statement) {
  const node =
    statement.type.startsWith('Export') && statement.declaration ? statement.declaration : statement

  if (node.type === 'ImportDeclaration') return IMPORTS
  if (node.type === 'TSTypeAliasDeclaration' || node.type === 'TSInterfaceDeclaration') return TYPES
  if (node.type === 'FunctionDeclaration') return FUNCTIONS

  if (node.type === 'ExpressionStatement') {
    const name = calleeNameOf(node.expression)
    return name ? groupOfCall(name) : null
  }

  if (node.type !== 'VariableDeclaration' || node.declarations.length !== 1) return null

  const init = node.declarations[0].init
  if (FUNCTION_TYPES.has(init?.type)) return FUNCTIONS

  const name = calleeNameOf(init)
  return name ? groupOfCall(name) : null
}

const vueScriptOrder = {
  meta: {
    docs: {
      description:
        'In a Vue file, top-level statements follow the fixed group order: imports, types, defines, composables and state, computed, lifecycle, functions, watchers.'
    }
  },
  create(context) {
    if (!context.filename.endsWith('.vue')) return {}

    return {
      Program(program) {
        let highest = IMPORTS

        for (const statement of program.body) {
          const group = groupOfStatement(statement)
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
    }
  }
}

export default {
  meta: { name: 'code-shape' },
  rules: {
    'blank-line-around-early-return': blankLineAroundEarlyReturn,
    'no-nested-call-argument': noNestedCallArgument,
    'vue-script-order': vueScriptOrder
  }
}
