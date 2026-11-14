import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const run = (name, files) => createSandbox({ files, checks: [name] }).runCheck(name)
const lineNumbers = (violations) => violations.map((violation) => violation.line)

describe('no-teleport-outside-overlay', () => {
  const check = (files) => run('no-teleport-outside-overlay', files)

  it('flags a template teleport, a render-function Teleport, and a Teleport import', () => {
    const result = check({
      'src/a.vue': '<template>\n  <Teleport to="body" />\n</template>',
      'src/b.ts': "import { h, Teleport } from 'vue'\nh(Teleport, {})"
    })
    expect(result.map(({ file, line }) => `${file}:${line}`)).toEqual([
      'src/a.vue:2',
      'src/b.ts:1',
      'src/b.ts:2'
    ])
  })

  it('exempts src/overlay', () => {
    expect(check({ 'src/overlay/layer.vue': '<teleport to="body"></teleport>' })).toEqual([])
  })

  it('does not exempt src/layout-context', () => {
    expect(check({ 'src/layout-context/x.vue': '<teleport to="body"></teleport>' })).toHaveLength(1)
  })

  it('ignores teleports inside comments', () => {
    const result = check({
      'src/a.vue': '<!-- <teleport to="body"> -->\n<div></div>',
      'src/b.ts': '// <teleport>\n/* h(Teleport, {}) */'
    })
    expect(result).toEqual([])
  })

  it('ignores non vue/ts files and files outside src', () => {
    expect(
      check({ 'src/a.css': '<teleport>', 'tests/a.vue': '<teleport>', 'docs/a.ts': 'h(Teleport)' })
    ).toEqual([])
  })

  it('does not match a similarly named element', () => {
    expect(check({ 'src/a.vue': '<teleporter></teleporter>' })).toEqual([])
  })
})

describe('no-z-index-outside-overlay', () => {
  const check = (files) => run('no-z-index-outside-overlay', files)
  const flagged = (text) => check({ 'src/a.vue': text }).length > 0

  it.each([
    'z-10',
    'class="z-10"',
    'hover:z-10',
    '-z-1',
    'z-auto',
    'z-[100]',
    'z-(--layer)',
    'md:!z-50',
    'z-index: 5'
  ])('flags %s', (text) => {
    expect(flagged(text)).toBe(true)
  })

  it.each(['size-10', 'fuzz-10', 'class="size-4 fuzz-1"', 'z-indexed', 'buzz-2'])(
    'does not flag %s',
    (text) => {
      expect(flagged(text)).toBe(false)
    }
  )

  it('exempts src/overlay and src/layout-context', () => {
    expect(
      check({ 'src/overlay/a.css': 'z-index: 1', 'src/layout-context/a.vue': 'class="z-10"' })
    ).toEqual([])
  })

  it('skips generated css and comments, and reports the right line', () => {
    const result = check({
      'src/styles/x.gen.css': 'z-index: 1',
      'src/a.css': '/* z-index: 1 */\n.a {\n  z-index: 2;\n}'
    })
    expect(result.map(({ file, line }) => `${file}:${line}`)).toEqual(['src/a.css:3'])
  })
})

describe('no-fixed-outside-overlay', () => {
  const check = (files) => run('no-fixed-outside-overlay', files)

  it('flags the fixed utility, important and variant forms, and position: fixed', () => {
    const result = check({
      'src/a.vue': 'class="fixed inset-0"\nclass="md:fixed"\nclass="fixed!"',
      'src/a.css': '.a {\n  position: fixed;\n}'
    })
    expect(lineNumbers(result.filter(({ file }) => file === 'src/a.vue'))).toEqual([1, 2, 3])
    expect(lineNumbers(result.filter(({ file }) => file === 'src/a.css'))).toEqual([2])
  })

  it('does not flag words that merely contain fixed', () => {
    expect(check({ 'src/a.vue': 'class="prefixed fixed-size unfixed"' })).toEqual([])
  })

  it('exempts src/overlay and src/layout-context', () => {
    expect(
      check({
        'src/overlay/a.css': 'position: fixed',
        'src/layout-context/a.css': 'position: fixed'
      })
    ).toEqual([])
  })

  it('ignores commented-out fixed', () => {
    expect(check({ 'src/a.css': '/* position: fixed */' })).toEqual([])
  })
})
