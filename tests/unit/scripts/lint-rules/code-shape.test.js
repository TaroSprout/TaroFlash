import { join } from 'node:path'
import { Linter } from 'eslint'
import tsParser from '@typescript-eslint/parser'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/code-shape.js'

const linter = new Linter({ configType: 'flat' })

const config = [
  {
    files: ['**/*.{js,vue}'],
    plugins: { 'code-shape': plugin },
    rules: {
      'code-shape/no-nested-call-argument': 'error',
      'code-shape/vue-script-order': 'error'
    },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
  }
]

function lint(source, path = 'src/x.js') {
  return linter
    .verify(source, config, { filename: join(process.cwd(), path) })
    .map((m) => m.message)
}

describe('code-shape/no-nested-call-argument', () => {
  test('flags a call passed directly as an argument', () => {
    expect(lint(`outer(inner())`)).toHaveLength(1)
  })

  test('flags a new expression passed as an argument', () => {
    expect(lint(`outer(new Thing())`)).toHaveLength(1)
  })

  test('flags a call inside a new expression argument', () => {
    expect(lint(`new Outer(inner())`)).toHaveLength(1)
  })

  test('flags a call as an object-literal value', () => {
    expect(lint(`outer({ a: inner() })`)).toHaveLength(1)
  })

  test('flags a call as an array element', () => {
    expect(lint(`outer([inner()])`)).toHaveLength(1)
  })

  test('flags a spread of a call', () => {
    expect(lint(`outer(...inner())`)).toHaveLength(1)
  })

  test('flags a spread of a call inside an object literal', () => {
    expect(lint(`outer({ ...inner() })`)).toHaveLength(1)
  })

  test('flags a call nested through object and array literals', () => {
    expect(lint(`outer({ a: [inner()] })`)).toHaveLength(1)
  })

  test('reports each nested call', () => {
    expect(lint(`outer(a(), b())`)).toHaveLength(2)
  })

  test('ignores a call inside an arrow function body', () => {
    expect(lint(`outer(() => inner())`)).toEqual([])
  })

  test('ignores a call inside a function expression body', () => {
    expect(lint(`outer(function () { return inner() })`)).toEqual([])
  })

  test('ignores member accesses and template literals', () => {
    expect(lint('outer(value.prop, `${name}`)')).toEqual([])
  })

  test('ignores a named local passed as an argument', () => {
    expect(lint(`const r = inner()\nouter(r)`)).toEqual([])
  })

  test('ignores array holes', () => {
    expect(lint(`outer([, 1])`)).toEqual([])
  })
})

describe('code-shape/no-nested-call-argument, Drizzle table columns', () => {
  test('allows a one-line column call in a table column object', () => {
    expect(lint(`sqliteTable('decks', { id: text().primaryKey() })`)).toEqual([])
  })

  test('flags a column call that spans lines', () => {
    const source = `sqliteTable('decks', {\n  cover: text().default({\n    a: 1\n  })\n})`
    expect(lint(source)).toHaveLength(1)
  })

  test('flags a call nested deeper than a column value', () => {
    expect(lint(`sqliteTable('decks', { id: [text()] })`)).toHaveLength(1)
  })

  test('flags a call in a table argument other than the column object', () => {
    expect(lint(`sqliteTable(name(), { id: text() })`)).toHaveLength(1)
  })

  test('flags a one-line object-value call outside a table builder', () => {
    expect(lint(`otherTable('decks', { id: text().primaryKey() })`)).toHaveLength(1)
  })
})

describe('code-shape/vue-script-order', () => {
  const vue = (source) => lint(source, 'src/components/card.vue')

  test('allows groups in order', () => {
    const source = [
      `import { ref } from 'vue'`,
      `const props = defineProps()`,
      `const n = ref(0)`,
      `const c = computed(() => n.value)`,
      `onMounted(() => {})`,
      `function go() {}`,
      `watch(n, () => {})`
    ].join('\n')
    expect(vue(source)).toEqual([])
  })

  test('reports computed placed before state', () => {
    const messages = vue(`const c = computed(() => 1)\nconst n = ref(0)`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below computed')
  })

  test('reports an import after other code', () => {
    const messages = vue(`const n = ref(0)\nimport { x } from 'y'`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('imports statement sits below')
  })

  test('reports a define after state', () => {
    expect(vue(`const n = ref(0)\ndefineEmits()`)).toHaveLength(1)
  })

  test('reports a function declaration before computed', () => {
    expect(vue(`function go() {}\nconst c = computed(() => 1)`)).toHaveLength(1)
  })

  test('treats an arrow function constant as a function', () => {
    expect(vue(`const go = () => {}\nconst c = computed(() => 1)`)).toHaveLength(1)
  })

  test('reports a lifecycle hook after a function', () => {
    expect(vue(`function go() {}\nonMounted(() => {})`)).toHaveLength(1)
  })

  test('reports a function after a watcher', () => {
    expect(vue(`watch(a, () => {})\nfunction go() {}`)).toHaveLength(1)
  })

  test('classifies an awaited use-composable call as state', () => {
    expect(vue(`const c = computed(() => 1)\nconst s = await useThing()`)).toHaveLength(1)
  })

  test('classifies an exported function by its declaration', () => {
    expect(vue(`watch(a, () => {})\nexport function go() {}`)).toHaveLength(1)
  })

  test('skips statements that name no group', () => {
    const source = `const c = computed(() => 1)\nconst x = 5\nconsole.log(x)\nconst y = foo()`
    expect(vue(source)).toEqual([])
  })

  test('skips multi-declarator variable statements', () => {
    expect(vue(`const c = computed(() => 1), d = ref(0)`)).toEqual([])
  })

  test('ignores a non-.vue file', () => {
    const source = `const c = computed(() => 1)\nconst n = ref(0)`
    expect(lint(source, 'src/composables/x.js')).toEqual([])
  })

  test('does not treat a .vue const .on(...) as lifecycle', () => {
    expect(vue(`const off = bus.on('x', () => {})\nconst n = ref(0)`)).toEqual([])
  })

  test('classifies onScopeDispose as lifecycle in a .vue file', () => {
    expect(vue(`function go() {}\nonScopeDispose(() => {})`)).toHaveLength(1)
  })
})

describe('code-shape/vue-script-order in setup stores and composables', () => {
  const store = (body) =>
    lint(`const useStore = defineStore('s', () => {\n${body}\n})`, 'src/stores/s.js')
  const composable = (source) => lint(source, 'src/composables/x.js')

  test('allows an ordered setup store body', () => {
    expect(
      store(
        `const n = ref(0)\nconst c = computed(() => n.value)\nfunction go() {}\nwatch(n, () => {})\nreturn { n }`
      )
    ).toEqual([])
  })

  test('reports an out-of-order setup store body', () => {
    const messages = store(`function go() {}\nconst n = ref(0)\nreturn { n }`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below functions')
  })

  test('checks a setup store given as a function expression', () => {
    const source = `const useStore = defineStore('s', function () {\nfunction go() {}\nconst n = ref(0)\n})`
    expect(lint(source, 'src/stores/s.js')).toHaveLength(1)
  })

  test('does not check an options store', () => {
    const source = `const useStore = defineStore('s', { state: () => ({}) })`
    expect(lint(source, 'src/stores/s.js')).toEqual([])
  })

  test('reports a misordered useX function declaration', () => {
    expect(composable(`function useThing() {\nfunction go() {}\nconst n = ref(0)\n}`)).toHaveLength(
      1
    )
  })

  test('reports a misordered exported useX const arrow', () => {
    expect(
      composable(`export const useThing = () => {\nfunction go() {}\nconst n = ref(0)\n}`)
    ).toHaveLength(1)
  })

  test('reports a misordered non-exported useX function', () => {
    expect(
      composable(`const useThing = function () {\nfunction go() {}\nconst n = ref(0)\n}`)
    ).toHaveLength(1)
  })

  test('allows an ordered composable', () => {
    expect(
      composable(
        `export function useThing() {\nconst n = ref(0)\nfunction go() {}\nreturn { n, go }\n}`
      )
    ).toEqual([])
  })

  test('does not check a function not named useX', () => {
    expect(composable(`function build() {\nfunction go() {}\nconst n = ref(0)\n}`)).toEqual([])
  })

  test('does not check a lowercase-after-use function', () => {
    expect(composable(`function user() {\nfunction go() {}\nconst n = ref(0)\n}`)).toEqual([])
  })

  test('ignores the final return of a composable', () => {
    expect(composable(`function useThing() {\nfunction go() {}\nreturn { go }\n}`)).toEqual([])
  })

  test('ignores the final return of a setup store', () => {
    expect(store(`watch(a, () => {})\nreturn { a }`)).toEqual([])
  })

  test('classes const off = x.on(...) as lifecycle in a composable', () => {
    const messages = composable(
      `function useThing() {\nfunction go() {}\nconst off = bus.on('x', go)\n}`
    )
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('lifecycle statement sits below functions')
  })

  test('allows const off = x.on(...) between computed and functions in a composable', () => {
    const body = `const c = computed(() => 1)\nconst off = bus.on('x', () => {})\nfunction go() {}`
    expect(composable(`function useThing() {\n${body}\n}`)).toEqual([])
  })

  test('classes const off = x.on(...) as lifecycle in a store', () => {
    expect(store(`function go() {}\nconst off = bus.on('x', go)`)).toHaveLength(1)
  })

  test('reports computed placed after a const .on(...) subscription', () => {
    expect(store(`const off = bus.on('x', () => {})\nconst c = computed(() => 1)`)).toHaveLength(1)
  })

  test('classes onScopeDispose as lifecycle in a composable', () => {
    expect(
      composable(`function useThing() {\nfunction go() {}\nonScopeDispose(() => {})\n}`)
    ).toHaveLength(1)
  })

  test('classes onScopeDispose as lifecycle in a store', () => {
    expect(store(`watch(a, () => {})\nonScopeDispose(() => {})`)).toHaveLength(1)
  })
})

describe('code-shape/vue-script-order provide of a computed', () => {
  const vue = (source) => lint(source, 'src/components/card.vue')
  const store = (body) =>
    lint(`const useStore = defineStore('s', () => {\n${body}\n})`, 'src/stores/s.js')
  const composable = (body) => lint(`function useThing() {\n${body}\n}`, 'src/composables/x.js')

  const ordered = `const layout = computed(() => 1)\nprovide(key, layout)\nfunction go() {}`
  const afterFunction = `const layout = computed(() => 1)\nfunction go() {}\nprovide(key, layout)`

  test('allows provide of a computed between the computed and functions in a composable', () => {
    expect(composable(ordered)).toEqual([])
  })

  test('allows provide of a computed between the computed and functions in a .vue file', () => {
    expect(vue(ordered)).toEqual([])
  })

  test('allows provide of a computed between the computed and functions in a store', () => {
    expect(store(ordered)).toEqual([])
  })

  test('reports provide of a computed placed after a function declaration', () => {
    const messages = composable(afterFunction)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('computed statement sits below functions')
  })

  test('reports provide of a computed placed after a function in a .vue file', () => {
    expect(vue(afterFunction)).toHaveLength(1)
  })

  test('reports provide of a use-composable result placed after a computed', () => {
    const messages = composable(
      `const editor = useEditor()\nconst layout = computed(() => 1)\nprovide(key, editor)`
    )
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below computed')
  })

  test('does not treat provide of a call result as computed', () => {
    const messages = composable(
      `const layout = computed(() => 1)\nprovide(key, someCall())`
    ).filter((message) => message.includes('sits below'))
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below computed')
  })

  test('does not treat provide of a member access as computed', () => {
    const messages = composable(`const layout = computed(() => 1)\nprovide(key, obj.prop)`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below computed')
  })
})

describe('code-shape/vue-script-order call fed by a computed', () => {
  const vue = (source) => lint(source, 'src/components/card.vue')
  const composable = (body) => lint(`function useThing() {\n${body}\n}`, 'src/composables/x.js')

  test('allows a useX call reading a computed between the computed and functions', () => {
    expect(
      composable(`const ref_el = computed(() => 1)\nuseFloating(ref_el)\nfunction go() {}`)
    ).toEqual([])
  })

  test('allows a destructured useX result reading a computed after the computed', () => {
    expect(
      composable(`const ref_el = computed(() => 1)\nconst { styles } = useFloating(ref_el)`)
    ).toEqual([])
  })

  test('allows a useX call whose callback reads a computed after the computed', () => {
    expect(
      composable(`const count = computed(() => 1)\nuseDock(() => ({ badge: count.value }))`)
    ).toEqual([])
  })

  test('allows a useX call reading a computed through an options object in a .vue file', () => {
    expect(vue(`const mw = computed(() => [])\nuseFloating(a, b, { middleware: mw })`)).toEqual([])
  })

  test('allows an awaited useX call reading a computed after the computed', () => {
    expect(vue(`const id = computed(() => 1)\nconst data = await useFetch(id)`)).toEqual([])
  })

  test('allows provide of an object literal holding a computed after the computed', () => {
    expect(composable(`const side = computed(() => 1)\nprovide(key, { side })`)).toEqual([])
  })

  test('reports a useX call reading a computed placed after a function', () => {
    const messages = composable(
      `const ref_el = computed(() => 1)\nfunction go() {}\nuseFloating(ref_el)`
    )
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('computed statement sits below functions')
  })

  test('reports a computed placed after a useX call reading an earlier computed', () => {
    const messages = composable(
      `const a = computed(() => 1)\nuseFloating(a)\nonMounted(() => {})\nconst b = computed(() => 2)`
    )
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('computed statement sits below lifecycle')
  })

  test('does not treat a property named like a computed as reading it', () => {
    const messages = composable(`const side = computed(() => 1)\nuseThing(obj.side)`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below computed')
  })

  test('does not treat an object key named like a computed as reading it', () => {
    const messages = composable(`const side = computed(() => 1)\nuseThing({ side: 1 })`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below computed')
  })

  test('does not move a non-composable call reading a computed', () => {
    const messages = composable(`const a = computed(() => 1)\nconst r = ref(a)`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('composables and state statement sits below computed')
  })
})

describe('code-shape/no-boolean-params', () => {
  const tsLinter = new Linter({ configType: 'flat' })
  const tsConfig = [
    {
      files: ['**/*.ts'],
      plugins: { 'code-shape': plugin },
      rules: { 'code-shape/no-boolean-params': 'error' },
      languageOptions: { parser: tsParser, ecmaVersion: 'latest', sourceType: 'module' }
    }
  ]

  function lintTs(source) {
    return tsLinter.verify(source, tsConfig, { filename: join(process.cwd(), 'src/x.ts') })
  }

  test.each([
    ['a declaration', 'function save(id: string, force: boolean) {}'],
    ['an arrow', 'const save = (id: string, force?: boolean) => id'],
    ['a method', 'class A { save(id: string, force: boolean) {} }'],
    ['a boolean default', 'function save(id, force = false) {}'],
    ['a typed default', 'function save(id: string, force: boolean = true) {}']
  ])('flags a boolean flag in %s', (_, source) => {
    expect(lintTs(source)).toHaveLength(1)
  })

  test('flags each boolean flag', () => {
    expect(lintTs('function f(a: boolean, b: boolean) {}')).toHaveLength(2)
  })

  test.each([
    ['a lone boolean setter', 'function setOpen(open: boolean) {}'],
    ['a named option object', 'function save(id: string, { force }: { force: boolean }) {}'],
    ['a call signature type', 'type Emit = (event: string, open: boolean) => void'],
    ['a boolean union', 'function f(id: string, value: boolean | string) {}']
  ])('allows %s', (_, source) => {
    expect(lintTs(source)).toEqual([])
  })
})
