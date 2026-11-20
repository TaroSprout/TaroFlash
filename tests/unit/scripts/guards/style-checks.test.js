import { afterEach, describe, expect, it } from 'vite-plus/test'
import { cleanupSandboxes, createSandbox } from './sandbox.js'

afterEach(cleanupSandboxes)

const run = (name, files) => createSandbox({ files, checks: [name] }).runCheck(name)
const where = (violations) => violations.map(({ file, line }) => `${file}:${line}`)

describe('no-width-media-query', () => {
  const flagged = (text, file = 'src/a.css') =>
    run('no-width-media-query', { [file]: text }).length > 0

  it.each([
    '@media (min-width: 640px) {',
    '@media (max-width: 40rem) {',
    '@media screen and (width >= 600px) {',
    "window.matchMedia('(min-width: 640px)')",
    "matchMedia('(max-device-width: 400px)')",
    "matchMedia('(600px <= width)')",
    'class="md:flex"',
    'class="max-lg:hidden"',
    'class="min-[700px]:flex"',
    'class="max-[500px]:hidden"',
    'class="hover:md:flex"'
  ])('flags %s', (text) => {
    expect(flagged(text, 'src/a.vue')).toBe(true)
  })

  it.each([
    '@media (min-height: 600px) {',
    '@media (pointer: coarse) {',
    '@media (prefers-reduced-motion: reduce) {',
    '@container (min-width: 400px) {',
    "matchMedia('(pointer: coarse)')",
    'class="@md:flex"',
    'class="@container"',
    'class="md-something"',
    'class="items-center"'
  ])('does not flag %s', (text) => {
    expect(flagged(text, 'src/a.vue')).toBe(false)
  })

  it.each([
    'const w = window.innerWidth',
    'const w = innerWidth',
    'const w = window.outerWidth',
    'const w = window?.innerWidth',
    'const w = screen.width',
    'const w = window.screen.availWidth',
    'const w = screen?.width',
    'const w = screen?.availWidth',
    'const w = window.visualViewport.width',
    'const w = window.visualViewport?.width',
    'const w = visualViewport?.width',
    'const w = document.documentElement.clientWidth',
    'const w = document.documentElement?.clientWidth',
    'const w = document?.documentElement?.clientWidth',
    'const w = window.screen .width',
    'const w = screen\n  .availWidth',
    'const w = screen\n  ?.width',
    'const w = window.visualViewport\n  ?.width',
    'const w = visualViewport .\n  width',
    'const w = document.documentElement\n.clientWidth',
    'const w = document.documentElement\n  ?.clientWidth'
  ])('flags the viewport width read %s with the viewportRead message', (text) => {
    const result = run('no-width-media-query', { 'src/a.ts': text })
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe(
      'Viewport width reads are retired; read the layout context instead of the viewport'
    )
  })

  it.each([
    'const h = window.innerHeight',
    'const h = window.outerHeight',
    'const w = el.clientWidth',
    'const w = this.$el.clientWidth',
    'const h = document.documentElement.clientHeight',
    'const h = screen.height',
    'const h = screen.availHeight',
    'const h = window.visualViewport.height',
    'const h = visualViewport?.height',
    'const h = visualViewport\n  ?.height',
    'const h = screen\n  .availHeight',
    'const h = document.documentElement\n.clientHeight',
    'const w = inner_width',
    'const w = myInnerWidth',
    'const w = innerWidths'
  ])('does not flag the near-miss %s', (text) => {
    expect(flagged(text, 'src/a.ts')).toBe(false)
  })

  it('does not flag a viewport width read inside the layout-context measurers', () => {
    expect(flagged('const w = window.innerWidth', 'src/layout-context/measurers/viewport.ts')).toBe(
      false
    )
  })

  it.each(['src/layout-context/measure-scheduler.ts', 'src/platform/device.ts'])(
    'flags a viewport width read in %s',
    (file) => {
      expect(flagged('const w = window.innerWidth', file)).toBe(true)
    }
  )

  it('still flags a width media string inside the layout-context measurers', () => {
    expect(
      flagged("matchMedia('(min-width: 640px)')", 'src/layout-context/measurers/viewport.ts')
    ).toBe(true)
  })

  it('reports each line once even when several patterns hit it', () => {
    const result = run('no-width-media-query', {
      'src/a.vue': 'a\nclass="md:flex lg:flex"\n'
    })
    expect(where(result)).toEqual(['src/a.vue:2'])
  })

  it('scans only css, vue and ts under src', () => {
    expect(
      run('no-width-media-query', {
        'src/a.md': '@media (min-width: 1px)',
        'x.css': '@media (min-width: 1px)'
      })
    ).toEqual([])
  })
})

describe('no-magic-lengths-in-geometry', () => {
  const check = (files) => run('no-magic-lengths-in-geometry', files)

  it('flags a raw px or rem length in css under the dock and layout-context', () => {
    const result = check({
      'src/layout-context/a.css': '.a {\n  width: 24px;\n  padding: 1.5rem;\n  margin: 0 8px;\n}'
    })
    expect(where(result)).toEqual([
      'src/layout-context/a.css:2',
      'src/layout-context/a.css:3',
      'src/layout-context/a.css:4'
    ])
  })

  it('does not count a bare-length custom property in css', () => {
    expect(
      check({ 'src/layout-context/a.css': ':root {\n  --x: 10px;\n  --y: 1.5rem;\n}' })
    ).toEqual([])
  })

  it('does not count a bare-length custom property in a vue style block', () => {
    expect(
      check({
        'src/components/dock/a.vue':
          '<template><div /></template>\n<style>\n.a {\n  --x: 10px;\n}\n</style>'
      })
    ).toEqual([])
  })

  it('still counts a custom property whose value is not a bare length', () => {
    const result = check({
      'src/layout-context/a.css': ':root {\n  --x: calc(100% - 10px);\n  --y: 10px 4px;\n}'
    })
    expect(where(result)).toEqual(['src/layout-context/a.css:2', 'src/layout-context/a.css:3'])
  })

  it('still counts a literal in a regular property of a vue style block next to a bare custom property', () => {
    const result = check({
      'src/components/dock/a.vue':
        '<template><div /></template>\n<style>\n.a {\n  --x: 10px;\n  width: 10px;\n}\n</style>'
    })
    expect(where(result)).toEqual(['src/components/dock/a.vue:5'])
  })

  it('allows 0px and 1px', () => {
    expect(
      check({ 'src/layout-context/a.css': '.a {\n  border: 1px solid red;\n  top: 0px;\n}' })
    ).toEqual([])
  })

  it('flags a magic length inside a vue style block at the right line', () => {
    const result = check({
      'src/components/dock/a.vue':
        '<template><div /></template>\n<style>\n.a {\n  height: 48px;\n}\n</style>'
    })
    expect(where(result)).toEqual(['src/components/dock/a.vue:4'])
  })

  it('flags a magic length in a tailwind arbitrary value, once per line', () => {
    const result = check({
      'src/components/dock/a.vue': '<template>\n  <div class="w-[320px] h-[2rem]" />\n</template>'
    })
    expect(where(result)).toEqual(['src/components/dock/a.vue:2'])
  })

  it('flags a magic length inside a quoted string in a vue style binding', () => {
    const result = check({
      'src/components/dock/a.vue':
        '<template>\n  <div :style="{ width: \'320px\' }" />\n</template>'
    })
    expect(where(result)).toEqual(['src/components/dock/a.vue:2'])
  })

  it('flags a magic length inside a quoted string in a ts file', () => {
    const result = check({ 'src/layout-context/a.ts': 'export const W = "44px"\n' })
    expect(where(result)).toEqual(['src/layout-context/a.ts:1'])
  })

  it('flags a magic length in a one-line css rule', () => {
    const result = check({ 'src/layout-context/a.css': '.dock { width: 320px; }' })
    expect(where(result)).toEqual(['src/layout-context/a.css:1'])
  })

  it('allows 0px and 1px inside quoted strings', () => {
    expect(
      check({ 'src/layout-context/a.ts': 'export const A = "0px"\nexport const B = \'1px\'\n' })
    ).toEqual([])
  })

  it('reports a style block length once, not again as a quoted string', () => {
    const result = check({
      'src/components/dock/a.vue':
        '<template><div /></template>\n<style>\n.a {\n  content: "48px";\n}\n</style>'
    })
    expect(where(result)).toEqual(['src/components/dock/a.vue:4'])
  })

  it('reports an @apply arbitrary length in a vue style block once', () => {
    const result = check({
      'src/layout-context/a.vue':
        '<template><div /></template>\n<style>\n.a {\n  @apply w-[320px];\n}\n</style>'
    })
    expect(where(result)).toEqual(['src/layout-context/a.vue:4'])
  })

  it('allows token-based arbitrary values', () => {
    expect(
      check({ 'src/components/dock/a.vue': '<div class="w-[var(--dock-width)] h-[1px]" />' })
    ).toEqual([])
  })

  it('does not flag lengths embedded in identifiers or decimals of another unit', () => {
    expect(
      check({
        'src/layout-context/a.css': '.a {\n  width: calc(var(--a) * 2);\n  line-height: 1.5;\n}'
      })
    ).toEqual([])
  })

  it('ignores files outside the dock and layout-context', () => {
    expect(check({ 'src/components/card/a.css': '.a { width: 24px; }' })).toEqual([])
  })
})

describe('css-var-single-writer', () => {
  const check = (files) => run('css-var-single-writer', files)

  it('reports every write site when a frame property is written in two files', () => {
    const result = check({
      'src/x/a.css': ':root {\n  --dock-width: 10px;\n}',
      'src/x/b.vue': '<style>\n.b {\n  --dock-width: 20px;\n}\n</style>'
    })
    expect(where(result)).toEqual(['src/x/a.css:2', 'src/x/b.vue:3'])
    expect(result[0].message).toBe('--dock-width is also written in src/x/b.vue')
  })

  it('counts setProperty calls as writers', () => {
    const result = check({
      'src/x/a.css': '.a {\n  --frame-top: 0;\n}',
      'src/x/b.ts': "el.style.setProperty('--frame-top', '4px')"
    })
    expect(where(result)).toEqual(['src/x/a.css:2', 'src/x/b.ts:1'])
  })

  it('scans a .vue file directly under src as a writer', () => {
    const result = check({
      'src/App.vue': '<style>\n.a {\n  --dock-width: 10px;\n}\n</style>',
      'src/x/b.css': ':root {\n  --dock-width: 20px;\n}'
    })
    expect(where(result)).toEqual(['src/App.vue:3', 'src/x/b.css:2'])
  })

  it('allows a property written several times in one file', () => {
    expect(check({ 'src/x/a.css': '.a {\n  --lane-x: 1;\n}\n.b {\n  --lane-x: 2;\n}' })).toEqual([])
  })

  it('ignores --content-grid- and non-frame properties', () => {
    expect(
      check({
        'src/x/a.css': '.a {\n  --content-grid-gap: 1;\n  --color: red;\n}',
        'src/x/b.css': '.a {\n  --content-grid-gap: 2;\n  --color: blue;\n}'
      })
    ).toEqual([])
  })

  it('does not treat reads as writes', () => {
    expect(
      check({
        'src/x/a.css': '.a {\n  --header-height: 1px;\n}',
        'src/x/b.css': '.b {\n  height: var(--header-height);\n}'
      })
    ).toEqual([])
  })
})

describe('no-dead-data-selector', () => {
  const check = (files) => run('no-dead-data-selector', files)

  it('flags an attribute selector with no writer', () => {
    const result = check({ 'src/a.css': '.a {\n}\n.b[data-state="open"] {\n}' })
    expect(where(result)).toEqual(['src/a.css:3'])
    expect(result[0].message).toBe('selector on data-state but nothing in src/** writes it')
  })

  it('passes when a template writes the attribute', () => {
    expect(
      check({
        'src/a.css': '.b[data-state="open"] {}',
        'src/a.vue': '<template><div data-state="open" /></template>'
      })
    ).toEqual([])
  })

  it('passes when a dataset assignment writes it, with camelCase mapped to kebab', () => {
    expect(
      check({
        'src/a.css': '.b[data-drag-state] {}',
        'src/a.ts': "el.dataset.dragState = 'on'"
      })
    ).toEqual([])
  })

  it('passes when a bracketed dataset key writes it', () => {
    expect(
      check({ 'src/a.css': '[data-mode=x] {}', 'src/a.ts': "el.dataset['mode'] = 'x'" })
    ).toEqual([])
  })

  it('flags tailwind data variants with no writer', () => {
    const result = check({ 'src/a.vue': '<div class="data-[open]:flex data-active:block" />' })
    expect(result.map(({ message }) => message)).toEqual([
      'selector on data-open but nothing in src/** writes it',
      'selector on data-active but nothing in src/** writes it'
    ])
  })

  it('does not treat a tailwind variant as a writer of its own attribute', () => {
    expect(check({ 'src/a.vue': '<div class="data-active:block" />' })).toHaveLength(1)
  })

  it('does not count getAttribute reads as writers', () => {
    const result = check({
      'src/a.css': '[data-flag] {}',
      'src/a.ts': "el.getAttribute('data-flag')"
    })
    expect(result).toHaveLength(1)
  })

  it('ignores data-testid selectors', () => {
    expect(check({ 'src/a.css': '[data-testid="x"] {}' })).toEqual([])
  })
})
