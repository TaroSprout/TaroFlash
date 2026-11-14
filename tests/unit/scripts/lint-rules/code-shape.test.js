import { join } from 'node:path'
import { Linter } from 'eslint'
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
})
