const TEST_NAMES = new Set(['test', 'it'])
const TEST_MODIFIERS = new Set(['only', 'skip', 'concurrent', 'fails', 'sequential', 'for'])
const WAIT_HELPERS = new Set(['sleep', 'wait', 'delay', 'waitForTimeout'])

function calleeName(callee) {
  const target = callee.type === 'MemberExpression' ? callee.property : callee
  const named = target.type === 'Identifier' && !callee.computed
  return named ? target.name : null
}

function isTestCallee(callee) {
  if (callee.type === 'Identifier') return TEST_NAMES.has(callee.name)
  if (callee.type !== 'MemberExpression' || callee.computed) return false
  if (callee.property.type !== 'Identifier' || !TEST_MODIFIERS.has(callee.property.name)) {
    return false
  }
  return isTestCallee(callee.object)
}

function isEachCallee(callee) {
  return (
    callee.type === 'CallExpression' &&
    callee.callee.type === 'MemberExpression' &&
    callee.callee.property.type === 'Identifier' &&
    callee.callee.property.name === 'each' &&
    isTestCallee(callee.callee.object)
  )
}

function isTestCall(node) {
  if (!isTestCallee(node.callee) && !isEachCallee(node.callee)) return false
  return node.arguments.some(
    (arg) => arg.type === 'ArrowFunctionExpression' || arg.type === 'FunctionExpression'
  )
}

function isAssertionCall(node) {
  const callee = node.callee
  if (callee.type === 'Identifier') return /^(expect|assert)/.test(callee.name)
  if (callee.type !== 'MemberExpression') return false
  const object = callee.object
  if (object.type === 'Identifier' && /^(expect|assert)/.test(object.name)) return true
  const name = calleeName(callee)
  return name !== null && /^(expect|assert)/.test(name)
}

function insidePromiseExecutor(node) {
  let current = node.parent
  while (current) {
    if (
      current.type === 'NewExpression' &&
      current.callee.type === 'Identifier' &&
      current.callee.name === 'Promise'
    ) {
      return true
    }
    current = current.parent
  }
  return false
}

const testingPinia = {
  meta: {
    docs: {
      description:
        'Tests use createTestingPinia; createPinia is allowed only as the argument of setActivePinia in store unit tests.'
    }
  },
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'createPinia') return
        const parent = node.parent
        if (
          parent?.type === 'CallExpression' &&
          parent.callee.type === 'Identifier' &&
          parent.callee.name === 'setActivePinia'
        ) {
          return
        }
        context.report({
          node,
          message:
            'createPinia() in a test mounts a real Pinia. Use createTestingPinia({ createSpy: vi.fn }) in global.plugins; createPinia is only for setActivePinia(createPinia()) in store unit tests.'
        })
      }
    }
  }
}

const noFixedWait = {
  meta: {
    docs: { description: 'Tests wait on a concrete trigger, never a fixed number of milliseconds.' }
  },
  create(context) {
    return {
      CallExpression(node) {
        const name = calleeName(node.callee)
        if (name === 'setTimeout' && insidePromiseExecutor(node)) {
          context.report({
            node,
            message:
              'A setTimeout-based wait is a fixed sleep, slow on a fast run and flaky on a slow one. Await a concrete trigger: flushPromises, nextTick, expect.poll, or vi.advanceTimersByTime.'
          })
          return
        }
        if (!WAIT_HELPERS.has(name)) return
        const first = node.arguments[0]
        if (first?.type !== 'Literal' || typeof first.value !== 'number') return
        context.report({
          node,
          message: `${name}(${first.value}) is a fixed wait, slow on a fast run and flaky on a slow one. Await a concrete trigger: flushPromises, nextTick, expect.poll, or vi.advanceTimersByTime.`
        })
      }
    }
  }
}

const noVmRead = {
  meta: {
    docs: { description: 'Tests never read wrapper.vm or call an internal method through it.' }
  },
  create(context) {
    return {
      MemberExpression(node) {
        if (node.computed || node.property.type !== 'Identifier' || node.property.name !== 'vm') {
          return
        }
        context.report({
          node,
          message:
            'Reading .vm reaches into component internals. Drive the component through user interactions and assert rendered output and emitted events.'
        })
      }
    }
  }
}

const assertionRequired = {
  meta: {
    docs: { description: 'Every test callback contains at least one assertion.' }
  },
  create(context) {
    const stack = []

    return {
      CallExpression(node) {
        if (isTestCall(node)) {
          stack.push({ call: node, asserted: false })
          return
        }
        if (stack.length && isAssertionCall(node)) stack[stack.length - 1].asserted = true
      },
      'CallExpression:exit'(node) {
        const top = stack[stack.length - 1]
        if (!top || top.call !== node) return
        stack.pop()
        if (top.asserted) return
        context.report({
          node,
          message:
            'This test has no expect/assert call, so it passes vacuously. Assert the outcome the test is named for.'
        })
      }
    }
  }
}

const STRING_SELECTOR_METHODS = new Set(['find', 'findAll', 'get', 'getAll'])
const COMPONENT_LOOKUPS = new Set(['findComponent', 'findAllComponents', 'getComponent'])
const TESTID_HELPERS = new Set(['testidEl', 'testidAll', 'testidNodes', 'findByTestid'])
const LOCATOR_METHODS = new Set(['getByTestId', 'locator'])
const QUERY_METHODS = new Set(['querySelector', 'querySelectorAll'])

function isStringArgument(node) {
  if (!node) return false
  if (node.type === 'TemplateLiteral') return true

  return node.type === 'Literal' && typeof node.value === 'string'
}

function isDocument(node) {
  if (node.type === 'Identifier') return node.name === 'document'

  return node.type === 'MemberExpression' && isDocument(node.object)
}

function isStoreCall(node) {
  return node.type === 'CallExpression' && /^use[A-Z]\w*Store$/.test(calleeName(node.callee) ?? '')
}

function rawSelectorKind(node) {
  const name = calleeName(node.callee)
  if (node.callee.type === 'Identifier') return TESTID_HELPERS.has(name) ? `${name}()` : null
  if (name === null) return null
  if (COMPONENT_LOOKUPS.has(name) || LOCATOR_METHODS.has(name)) return `.${name}()`
  if (QUERY_METHODS.has(name) && isDocument(node.callee.object)) return `document.${name}()`
  if (isStoreCall(node.callee.object)) return null
  if (STRING_SELECTOR_METHODS.has(name) && isStringArgument(node.arguments[0])) {
    return `.${name}() with a selector string`
  }

  return null
}

const noRawSelector = {
  meta: {
    docs: {
      description:
        'Specs read the DOM only through tests/support view and section objects, never a raw selector or component lookup.'
    }
  },
  create(context) {
    return {
      CallExpression(node) {
        const kind = rawSelectorKind(node)
        if (!kind) return
        context.report({
          node,
          message: `${kind} queries the DOM straight from the spec, so a renamed testid or component breaks every spec that spelled it. Read it through a getter on the view or section object in tests/support, adding the getter there if it is missing.`
        })
      }
    }
  }
}

export default {
  meta: { name: 'test-hygiene' },
  rules: {
    'testing-pinia': testingPinia,
    'no-fixed-wait': noFixedWait,
    'no-vm-read': noVmRead,
    'assertion-required': assertionRequired,
    'no-raw-selector': noRawSelector
  }
}
