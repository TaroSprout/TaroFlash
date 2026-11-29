import { join } from 'node:path'
import { Linter } from 'eslint'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/watchers.js'

const linter = new Linter({ configType: 'flat' })

function lint(rule, source, path = 'src/components/card.js') {
  const config = [
    {
      files: ['**/*.{js,ts}'],
      plugins: { watchers: plugin },
      rules: { [`watchers/${rule}`]: 'error' },
      languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
    }
  ]
  return linter
    .verify(source, config, { filename: join(process.cwd(), path) })
    .map((m) => m.message)
}

const VUE = `import { watch, watchEffect } from 'vue'\n`

describe('watchers/no-watch', () => {
  test('flags watch imported from vue', () => {
    const messages = lint('no-watch', `${VUE}watch(a, () => run())`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('watch() hides control flow')
  })

  test('flags watchEffect, watchPostEffect and watchSyncEffect', () => {
    const source = `import { watchEffect, watchPostEffect, watchSyncEffect } from 'vue'
watchEffect(() => run())
watchPostEffect(() => run())
watchSyncEffect(() => run())`
    expect(lint('no-watch', source)).toHaveLength(3)
  })

  test('flags an aliased import', () => {
    const source = `import { watch as observe } from 'vue'\nobserve(a, () => run())`
    expect(lint('no-watch', source)).toHaveLength(1)
  })

  test('ignores a watch not imported from vue', () => {
    expect(lint('no-watch', `import { watch } from 'chokidar'\nwatch('src')`)).toEqual([])
  })

  test('ignores a local function named watch', () => {
    expect(lint('no-watch', `function watch() {}\nwatch()`)).toEqual([])
  })

  test('flags watchers called through a namespace import', () => {
    const source = `import * as Vue from 'vue'
Vue.watch(a, () => run())
Vue['watchEffect'](() => run())`
    expect(lint('no-watch', source)).toHaveLength(2)
  })

  test('ignores other namespace members and non-vue namespaces', () => {
    const source = `import * as Vue from 'vue'
import * as fs from 'node:fs'
Vue.computed(() => 1)
fs.watch('src')`
    expect(lint('no-watch', source)).toEqual([])
  })

  test('ignores a parameter or local that shadows the import', () => {
    const source = `${VUE}function run(watch) { watch(a) }
function go() { const watchEffect = noop; watchEffect() }
const fn = ({ watch }) => watch()`
    expect(lint('no-watch', source)).toEqual([])
  })

  test('ignores a parameter that shadows a namespace import', () => {
    const source = `import * as Vue from 'vue'\nfunction run(Vue) { Vue.watch(a) }`
    expect(lint('no-watch', source)).toEqual([])
  })

  test('flags a call written before its import declaration', () => {
    const source = `watch(a, () => run())\n${VUE}`
    expect(lint('no-watch', source)).toHaveLength(1)
  })

  test('skips the helper files that own the legitimate watch', () => {
    const source = `${VUE}watch(a, () => run())`
    expect(lint('no-watch', source, 'src/composables/ui/element-binding.ts')).toEqual([])
    expect(lint('no-watch', source, 'src/composables/query-error-notice.ts')).toEqual([])
  })

  test('skips test files', () => {
    expect(lint('no-watch', `${VUE}watch(a, () => run())`, 'src/card.test.js')).toEqual([])
  })
})

describe('watchers/no-watch-to-assign', () => {
  test('flags a callback that only copies the new value', () => {
    const messages = lint('no-watch-to-assign', `${VUE}watch(rate, (r) => (saved.value = r))`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('writable computed')
  })

  test('flags a block body assigning a derived value', () => {
    const source = `${VUE}watch(() => props.title, (title) => { draft.value = title.trim() })`
    expect(lint('no-watch-to-assign', source)).toHaveLength(1)
  })

  test('ignores an assignment that does not use the new value', () => {
    expect(lint('no-watch-to-assign', `${VUE}watch(a, () => { open.value = false })`)).toEqual([])
  })

  test('ignores a property name that matches the parameter', () => {
    const source = `${VUE}watch(a, (value) => { saved.value = defaults.value })
watch(b, (value) => { saved.value = { value: 1 } })`
    expect(lint('no-watch-to-assign', source)).toEqual([])
  })

  test('still flags a shorthand property reading the parameter', () => {
    const source = `${VUE}watch(a, (value) => { saved.value = { value } })`
    expect(lint('no-watch-to-assign', source)).toHaveLength(1)
  })

  test('ignores a callback that also calls something', () => {
    const source = `${VUE}watch(a, (v) => { saved.value = v; persist() })`
    expect(lint('no-watch-to-assign', source)).toEqual([])
  })

  test('ignores watchEffect', () => {
    expect(lint('no-watch-to-assign', `${VUE}watchEffect(() => { a.value = b.value })`)).toEqual([])
  })
})

describe('watchers/no-watch-to-emit', () => {
  test('flags a callback that only emits', () => {
    const messages = lint('no-watch-to-emit', `${VUE}watch(open, (v) => emit('toggle', v))`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('Emit from the handler')
  })

  test('flags a conditional emit', () => {
    const source = `${VUE}watch(done, (v) => { if (v) emit('done') })`
    expect(lint('no-watch-to-emit', source)).toHaveLength(1)
  })

  test('ignores a callback that does more than emit', () => {
    const source = `${VUE}watch(done, (v) => { emit('done'); reset() })`
    expect(lint('no-watch-to-emit', source)).toEqual([])
  })
})

describe('watchers/no-watch-clear-error', () => {
  test('flags a callback that only resets an error ref', () => {
    const messages = lint('no-watch-clear-error', `${VUE}watch(email, () => { error.value = '' })`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('input handler')
  })

  test('flags undefined, empty object and a clear call', () => {
    const source = `${VUE}watch(a, () => { error_message.value = undefined })
watch(b, () => { form.errors = {} })
watch(c, () => clearOnInput())`
    expect(lint('no-watch-clear-error', source)).toHaveLength(3)
  })

  test('ignores resetting a non-error field', () => {
    expect(lint('no-watch-clear-error', `${VUE}watch(a, () => { query.value = '' })`)).toEqual([])
  })

  test('ignores setting an error to a real value', () => {
    const source = `${VUE}watch(a, (v) => { error.value = v ? 'bad' : '' })`
    expect(lint('no-watch-clear-error', source)).toEqual([])
  })
})

describe('watchers/no-watch-transition', () => {
  test('flags comparing the previous value', () => {
    const source = `${VUE}watch(status, (now, before) => { if (before === 'busy' && now === 'idle') ding() })`
    const messages = lint('no-watch-transition', source)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('Expose an event or callback')
  })

  test('ignores a rebind that uses previous without testing it', () => {
    const source = `${VUE}watch(el, (next, old) => { detach(old); attach(next) })`
    expect(lint('no-watch-transition', source)).toEqual([])
  })

  test('ignores a property name that matches the previous parameter', () => {
    const source = `${VUE}watch(a, (next, previous) => { if (cache.previous === next) run(previous) })`
    expect(lint('no-watch-transition', source)).toEqual([])
  })

  test('ignores an unused previous parameter', () => {
    const source = `${VUE}watch(el, (next, _prev, onCleanup) => { if (next) onCleanup(stop) })`
    expect(lint('no-watch-transition', source)).toEqual([])
  })
})
