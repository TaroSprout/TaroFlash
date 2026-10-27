const WINDOW_APIS = new Set(['open', 'visualViewport'])
const NAVIGATOR_APIS = new Set(['mediaSession', 'audioSession', 'share', 'vibrate'])

function isExempt(filename) {
  return filename.includes('/src/platform/') || /\.(test|spec)\.[cm]?[jt]sx?$/.test(filename) // Matches a test or spec file name ending in .test or .spec followed by a js, ts, jsx, tsx, mjs, cjs, mts or cts extension.
}

function propertyName(node) {
  if (!node.computed && node.property.type === 'Identifier') return node.property.name
  if (node.property.type === 'Literal' && typeof node.property.value === 'string') {
    return node.property.value
  }
  return null
}

function objectName(node) {
  const object = node.object
  if (object.type === 'Identifier') return object.name
  if (object.type === 'MemberExpression') return propertyName(object)
  return null
}

function offenderOf(node) {
  const owner = objectName(node)
  const name = propertyName(node)
  if (name === null) return null
  if (owner === 'window' && WINDOW_APIS.has(name)) return `window.${name}`
  if (owner === 'navigator' && NAVIGATOR_APIS.has(name)) return `navigator.${name}`
  if (owner === 'Capacitor' && name === 'isNativePlatform') return 'Capacitor.isNativePlatform()'
  return null
}

function message(what) {
  return `${what} is runtime-specific and belongs in src/platform/. Call the capability from @/platform/<capability> instead.`
}

const onlyInPlatform = {
  meta: {
    docs: {
      description:
        'Capacitor imports and browser APIs that differ by runtime are used only in src/platform/.'
    }
  },
  create(context) {
    if (isExempt(context.filename)) return {}

    function checkSource(node, source) {
      if (source?.type !== 'Literal' || typeof source.value !== 'string') return
      if (!source.value.startsWith('@capacitor/')) return
      context.report({ node, message: message(`Importing ${source.value}`) })
    }

    return {
      ImportDeclaration(node) {
        checkSource(node, node.source)
      },
      ImportExpression(node) {
        checkSource(node, node.source)
      },
      ExportNamedDeclaration(node) {
        if (node.source) checkSource(node, node.source)
      },
      ExportAllDeclaration(node) {
        checkSource(node, node.source)
      },
      MemberExpression(node) {
        const offender = offenderOf(node)
        if (offender) context.report({ node, message: message(offender) })
      },
      // Catches visualViewport used as a bare global; a property access or an object key named visualViewport is skipped, since window.visualViewport is already reported by the MemberExpression check.
      Identifier(node) {
        if (node.name !== 'visualViewport') return
        const parent = node.parent
        if (parent?.type === 'MemberExpression' && parent.property === node) return
        if (parent?.type === 'Property' && parent.key === node && !parent.computed) return
        context.report({ node, message: message('visualViewport') })
      }
    }
  }
}

export default {
  meta: { name: 'platform' },
  rules: {
    'only-in-platform': onlyInPlatform
  }
}
