import { describe, test, expect, beforeAll } from 'vite-plus/test'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { compile } from 'tailwindcss'

const CSS_PATH = resolve(process.cwd(), 'src/styles/custom-variants.css')

async function loadStylesheet(id, base) {
  const resolved =
    id === 'tailwindcss'
      ? resolve(process.cwd(), 'node_modules/tailwindcss/index.css')
      : resolve(base, id)
  return { path: resolved, base: dirname(resolved), content: readFileSync(resolved, 'utf-8') }
}

let built

beforeAll(async () => {
  const source = readFileSync(CSS_PATH, 'utf-8')
  const css = `@import 'tailwindcss';\n${source}\n@utility bgx-slide { animation: none; }\n@utility fake-blur { backdrop-filter: blur(4px); }` // minimal stand-ins for the real utilities (bg-utils.css, the theme's --blur-4 token), scoped to what custom-variants.css gates
  const compiled = await compile(css, { base: process.cwd(), loadStylesheet })
  built = compiled.build([
    'motion-rich:bgx-slide',
    'tier-full:fake-blur',
    ...Object.keys(FLAG_VARIANTS).map((variant) => `${variant}:flex`)
  ])
})

const FLAG_VARIANTS = {
  'left-hand': 'data-left-hand',
  'bottom-dock': 'data-layout-mode',
  'side-dock': 'data-layout-mode',
  desktop: 'data-layout-mode',
  'dock-lane-app': 'data-dock-lane',
  'dock-lane-os': 'data-dock-lane',
  'top-status-bar': 'data-top-status-bar',
  'camera-top-left': 'data-camera-corner',
  'camera-bottom-right': 'data-camera-corner'
}

const FLAG_VALUES = {
  'left-hand': 'true',
  'bottom-dock': 'bottom-dock',
  'side-dock': 'side-dock',
  desktop: 'desktop',
  'dock-lane-app': 'app',
  'dock-lane-os': 'os',
  'top-status-bar': 'true',
  'camera-top-left': 'top-left',
  'camera-bottom-right': 'bottom-right'
}

describe('custom-variants.css — flag variants', () => {
  test.each(Object.entries(FLAG_VARIANTS))(
    '%s is keyed to its flag on itself and its descendants',
    (variant, attribute) => {
      const selector = `[${attribute}='${FLAG_VALUES[variant]}']`
      const rule = built.match(new RegExp(`\\.${variant}\\\\:flex\\s*{\\s*&:where\\(([^)]*)\\)`))

      expect(rule).not.toBeNull()
      expect(rule[1].replace(/\s+/g, ' ')).toBe(`${selector} *, ${selector}`)
    }
  )
})

describe('custom-variants.css — motion-rich', () => {
  test('gates bgx-slide behind data-motion !== minimal and no-preference reduced motion', () => {
    expect(built).toMatch(
      /\.motion-rich\\:bgx-slide\s*{\s*@media \(prefers-reduced-motion: no-preference\) {\s*:root:not\(\[data-motion='minimal'\]\) & {\s*animation: none;/
    )
  })
})

describe('custom-variants.css — tier-full', () => {
  test('gates fake-blur behind data-motion === full only, with no reduced-motion media query', () => {
    expect(built).toMatch(/\.tier-full\\:fake-blur\s*{\s*:root\[data-motion='full'\] & {/)
    expect(built).not.toMatch(/\.tier-full\\:fake-blur[\s\S]*prefers-reduced-motion/) // the gate must never fold in prefers-reduced-motion the way motion-rich does above
  })
})
