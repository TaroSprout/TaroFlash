import { join } from 'node:path'
import { Linter } from 'eslint'
import { describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/test-hygiene.js'

const linter = new Linter({ configType: 'flat' })

function lintWith(rule, source) {
  const config = [
    {
      files: ['**/*.js'],
      plugins: { 'test-hygiene': plugin },
      rules: { [`test-hygiene/${rule}`]: 'error' },
      languageOptions: { ecmaVersion: 'latest', sourceType: 'module' }
    }
  ]
  return linter
    .verify(source, config, { filename: join(process.cwd(), 'tests/unit/x.test.js') })
    .map((m) => m.message)
}

describe('test-hygiene/testing-pinia', () => {
  const lint = (source) => lintWith('testing-pinia', source)

  test('flags createPinia in plugins', () => {
    const messages = lint(`mount(C, { global: { plugins: [createPinia()] } })`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('createTestingPinia')
  })

  test('flags a bare createPinia assignment', () => {
    expect(lint(`const pinia = createPinia()`)).toHaveLength(1)
  })

  test('allows createPinia as the direct argument of setActivePinia', () => {
    expect(lint(`setActivePinia(createPinia())`)).toEqual([])
  })

  test('flags createPinia as an argument of another call', () => {
    expect(lint(`other(createPinia())`)).toHaveLength(1)
  })

  test('flags createPinia nested inside setActivePinia arguments', () => {
    expect(lint(`setActivePinia([createPinia()])`)).toHaveLength(1)
  })

  test('ignores createTestingPinia', () => {
    expect(lint(`createTestingPinia({ createSpy: vi.fn })`)).toEqual([])
  })
})

describe('test-hygiene/no-fixed-wait', () => {
  const lint = (source) => lintWith('no-fixed-wait', source)

  test('flags setTimeout inside a Promise executor', () => {
    expect(lint(`await new Promise((r) => setTimeout(r, 50))`)).toHaveLength(1)
  })

  test('flags setTimeout nested deeper inside a Promise executor', () => {
    expect(lint(`new Promise((r) => { if (x) { setTimeout(r, 5) } })`)).toHaveLength(1)
  })

  test('ignores setTimeout outside a Promise executor', () => {
    expect(lint(`setTimeout(fn, 50)`)).toEqual([])
  })

  test.each(['sleep', 'wait', 'delay', 'waitForTimeout'])('flags %s with a number', (name) => {
    const messages = lint(`await ${name}(100)`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain(`${name}(100)`)
  })

  test('flags a helper called as a method', () => {
    expect(lint(`await page.waitForTimeout(100)`)).toHaveLength(1)
  })

  test('ignores a wait helper with a non-literal argument', () => {
    expect(lint(`await sleep(ms)`)).toEqual([])
  })

  test('ignores a wait helper with a string argument', () => {
    expect(lint(`await wait('selector')`)).toEqual([])
  })

  test('ignores a wait helper called with no arguments', () => {
    expect(lint(`await wait()`)).toEqual([])
  })

  test('ignores other calls', () => {
    expect(lint(`await flushPromises()`)).toEqual([])
  })
})

describe('test-hygiene/no-vm-read', () => {
  const lint = (source) => lintWith('no-vm-read', source)

  test('flags reading the vm property', () => {
    const messages = lint(`const v = wrapper.vm`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('.vm')
  })

  test('flags a method call through vm', () => {
    expect(lint(`wrapper.vm.open()`)).toHaveLength(1)
  })

  test('ignores a computed vm key', () => {
    expect(lint(`wrapper[vm]`)).toEqual([])
  })

  test('ignores a standalone vm identifier and other properties', () => {
    expect(lint(`const vm = 1\nwrapper.html()`)).toEqual([])
  })
})

describe('test-hygiene/assertion-required', () => {
  const lint = (source) => lintWith('assertion-required', source)

  test('flags a test with no assertion', () => {
    const messages = lint(`test('a', () => { doThing() })`)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('no expect/assert')
  })

  test('flags an it with no assertion', () => {
    expect(lint(`it('a', () => {})`)).toHaveLength(1)
  })

  test('accepts expect', () => {
    expect(lint(`test('a', () => { expect(1).toBe(1) })`)).toEqual([])
  })

  test('accepts assert', () => {
    expect(lint(`test('a', () => { assert.equal(1, 1) })`)).toEqual([])
  })

  test('accepts a bare assert call', () => {
    expect(lint(`test('a', () => { assert(true) })`)).toEqual([])
  })

  test('accepts an expect.x helper call', () => {
    expect(lint(`test('a', () => { expect.assertions(1) })`)).toEqual([])
  })

  test('accepts a helper method whose name starts with expect', () => {
    expect(lint(`test('a', () => { helpers.expectVisible(el) })`)).toEqual([])
  })

  test('accepts a helper identifier starting with assert', () => {
    expect(lint(`test('a', () => { assertVisible(el) })`)).toEqual([])
  })

  test.each(['only', 'skip', 'concurrent', 'fails', 'sequential'])(
    'flags an empty test.%s',
    (modifier) => {
      expect(lint(`test.${modifier}('a', () => {})`)).toHaveLength(1)
    }
  )

  test('accepts an asserting it.only', () => {
    expect(lint(`it.only('a', () => { expect(1).toBe(1) })`)).toEqual([])
  })

  test('flags an empty test.each callback', () => {
    expect(lint(`test.each([1, 2])('a', (n) => { use(n) })`)).toHaveLength(1)
  })

  test('accepts an asserting test.each callback', () => {
    expect(lint(`test.each([1, 2])('a', (n) => { expect(n).toBeTruthy() })`)).toEqual([])
  })

  test('flags an empty test.skip.each callback', () => {
    expect(lint(`test.skip.each([1])('a', () => {})`)).toHaveLength(1)
  })

  test('accepts an async test asserting after await', () => {
    expect(lint(`test('a', async () => { await go(); expect(1).toBe(1) })`)).toEqual([])
  })

  test('ignores a test call without a callback', () => {
    expect(lint(`test.todo('a')\ntest('b')`)).toEqual([])
  })

  test('reports only the test lacking an assertion', () => {
    expect(lint(`test('a', () => {})\ntest('b', () => { expect(1).toBe(1) })`)).toHaveLength(1)
  })

  test('does not credit an assertion to a sibling test', () => {
    const source = `describe('s', () => { test('a', () => {})\ntest('b', () => { expect(1).toBe(1) }) })`
    expect(lint(source)).toHaveLength(1)
  })

  test('ignores assertion-like calls outside any test', () => {
    expect(lint(`expect(1).toBe(1)`)).toEqual([])
  })
})

describe('test-hygiene/no-raw-selector', () => {
  const lint = (source) => lintWith('no-raw-selector', source)

  test.each([
    `wrapper.find('[data-testid="x"]')`,
    'wrapper.findAll(`[data-testid="${id}"]`)',
    `wrapper.get('input')`,
    `wrapper.getAll('img')`
  ])('flags a string selector: %s', (source) => {
    const messages = lint(source)
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('tests/support')
  })

  test.each(['findComponent', 'findAllComponents', 'getComponent'])('flags .%s', (name) => {
    expect(lint(`wrapper.${name}(Child)`)).toHaveLength(1)
  })

  test.each(['testidEl', 'testidAll', 'testidNodes', 'findByTestid'])('flags %s', (name) => {
    expect(lint(`${name}(wrapper, 'x')`)).toHaveLength(1)
  })

  test.each([
    `document.querySelector('.x')`,
    `document.querySelectorAll('.x')`,
    `document.body.querySelector('.x')`
  ])('flags a document query: %s', (source) => {
    expect(lint(source)).toHaveLength(1)
  })

  test.each([`page.getByTestId('x')`, `page.locator('input')`, `row.getByTestId('x')`])(
    'flags a Playwright locator: %s',
    (source) => {
      expect(lint(source)).toHaveLength(1)
    }
  )

  test.each([
    `shop.detail.name.text()`,
    `items.find((item) => item.id === 1)`,
    `map.get(key)`,
    `element.querySelector('.x')`,
    `find('x')`,
    `useOverlayStore().find('bound-layer')`
  ])('ignores %s', (source) => {
    expect(lint(source)).toEqual([])
  })
})
