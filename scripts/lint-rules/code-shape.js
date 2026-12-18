/**
 * Oxlint rules for the mechanical parts of the code-shape rules: a blank line
 * around an early `return` or `throw` guard, so validation reads as its own phase.
 *
 * Wired up in vite.config.ts's `lint` block; runs on `vp lint` and `vp check`.
 */

import { vueScriptOrder } from './script-order.js'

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

const TABLE_BUILDERS = new Set(['sqliteTable'])

function isOneLineTableColumn(call, position, inner) {
  const isTableBuilder = call.callee.type === 'Identifier' && TABLE_BUILDERS.has(call.callee.name)
  if (!isTableBuilder || position !== 1) return false

  const isColumnValue =
    inner.parent?.type === 'Property' && inner.parent.parent === call.arguments[1]
  return isColumnValue && inner.loc.start.line === inner.loc.end.line
}

function* reportableArgumentCalls(call, position) {
  for (const inner of nestedCalls(call.arguments[position])) {
    if (!isOneLineTableColumn(call, position, inner)) yield inner
  }
}

function* reportableCalls(call) {
  for (const position of call.arguments.keys()) yield* reportableArgumentCalls(call, position)
}

const noNestedCallArgument = {
  meta: {
    docs: {
      description:
        'A call or `new` does not take another call or `new` as an argument, directly or as a value inside an object or array literal argument; name the inner result first. The column object of a Drizzle table may hold one-line column calls.'
    }
  },
  create(context) {
    function check(node) {
      for (const inner of reportableCalls(node)) {
        context.report({
          node: inner,
          message:
            'Assign this nested call to a named local before passing it, so each step reads and debugs on its own line.'
        })
      }
    }

    return { CallExpression: check, NewExpression: check }
  }
}

const FUNCTION_TYPES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression'
])

function isBooleanParam(param) {
  if (param.type === 'AssignmentPattern') {
    if (param.right.type === 'Literal' && typeof param.right.value === 'boolean') return true
    return isBooleanParam(param.left)
  }
  return param.typeAnnotation?.typeAnnotation?.type === 'TSBooleanKeyword'
}

const noBooleanParams = {
  meta: {
    docs: {
      description:
        'A function with more than one parameter takes no boolean flag parameter; a lone boolean parameter is a setter and stays allowed.'
    }
  },
  create(context) {
    function check(node) {
      if (node.params.length < 2) return

      for (const param of node.params) {
        if (!isBooleanParam(param)) continue
        context.report({
          node: param,
          message:
            'This boolean flag makes every call site read as a bare true/false and hides a second behaviour inside one function. Split it into two named functions, or take a named option object.'
        })
      }
    }

    return Object.fromEntries([...FUNCTION_TYPES].map((type) => [type, check]))
  }
}

export default {
  meta: { name: 'code-shape' },
  rules: {
    'blank-line-around-early-return': blankLineAroundEarlyReturn,
    'no-boolean-params': noBooleanParams,
    'no-nested-call-argument': noNestedCallArgument,
    'vue-script-order': vueScriptOrder
  }
}
