/**
 * Oxlint rules for the mechanical parts of the code-shape rules: a blank line
 * around an early `return` or `throw` guard, so validation reads as its own phase.
 *
 * Wired up in vite.config.ts's `lint` block; runs on `vp lint` and `vp check`.
 */

/** An `if` with no `else` that leaves through `return` or `throw`, alone or as its block's last statement. */
function isGuard(node) {
  if (node?.type !== 'IfStatement' || node.alternate) return false
  const exit = node.consequent.type === 'BlockStatement' ? node.consequent.body.at(-1) : node.consequent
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

export default {
  meta: { name: 'code-shape' },
  rules: {
    'blank-line-around-early-return': blankLineAroundEarlyReturn
  }
}
