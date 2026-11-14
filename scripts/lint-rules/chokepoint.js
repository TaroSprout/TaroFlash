const MEASURE_MEMBERS = new Set([
  'getBoundingClientRect',
  'getClientRects',
  'innerWidth',
  'innerHeight',
  'outerWidth',
  'outerHeight',
  'matchMedia'
])
const OBSERVERS = new Set(['ResizeObserver', 'IntersectionObserver'])
const SELECTOR_METHODS = new Set(['querySelector', 'querySelectorAll', 'closest', 'matches'])

function isTestFile(filename) {
  return /\.(test|spec)\.[cm]?[jt]sx?$/.test(filename) // Matches a test or spec file name ending in .test or .spec followed by a js, ts, jsx, tsx, mjs, cjs, mts or cts extension.
}

function isMeasurer(filename) {
  return (
    filename.includes('/src/layout-context/measurers/') ||
    filename.endsWith('/src/layout-context/measure-scheduler.ts') ||
    filename.includes('/src/platform/')
  )
}

function propertyName(node) {
  if (!node.computed && node.property.type === 'Identifier') return node.property.name
  if (node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return null
}

function measureMessage(what) {
  return `${what} reads layout or viewport geometry, which belongs in src/layout-context/measurers/. Read it from the layout context instead of measuring the DOM here.`
}

function selectorMessage(method) {
  return `${method}() must not select by data-testid; test ids are for tests only. Select by a role, class, or data attribute meant for runtime use.`
}

function containsTestId(node) {
  if (node.type === 'Literal') {
    return typeof node.value === 'string' && node.value.includes('data-testid')
  }
  if (node.type === 'TemplateLiteral') {
    return node.quasis.some((quasi) => quasi.value.raw.includes('data-testid'))
  }
  return false
}

const onlyInMeasurers = {
  meta: {
    docs: {
      description:
        'Layout and viewport geometry reads live only in the layout-context measurers and the platform layer.'
    }
  },
  create(context) {
    if (isTestFile(context.filename) || isMeasurer(context.filename)) return {}

    return {
      MemberExpression(node) {
        const name = propertyName(node)
        if (name !== null && MEASURE_MEMBERS.has(name)) {
          context.report({ node, message: measureMessage(name) })
        }
      },
      NewExpression(node) {
        if (node.callee.type !== 'Identifier' || !OBSERVERS.has(node.callee.name)) return
        context.report({ node, message: measureMessage(`new ${node.callee.name}`) })
      },
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'matchMedia') return
        context.report({ node, message: measureMessage('matchMedia') })
      }
    }
  }
}

const noTestidSelector = {
  meta: {
    docs: {
      description: 'data-testid is for tests; runtime code never selects elements by it.'
    }
  },
  create(context) {
    if (isTestFile(context.filename)) return {}

    return {
      CallExpression(node) {
        const callee = node.callee
        if (callee.type !== 'MemberExpression') return
        const method = propertyName(callee)
        if (method === null || !SELECTOR_METHODS.has(method)) return
        if (!node.arguments.some(containsTestId)) return
        context.report({ node, message: selectorMessage(method) })
      }
    }
  }
}

export default {
  meta: { name: 'chokepoint' },
  rules: {
    'only-in-measurers': onlyInMeasurers,
    'no-testid-selector': noTestidSelector
  }
}
