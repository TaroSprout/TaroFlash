import { describe, test, expect } from 'vite-plus/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SFC_PATH = resolve(process.cwd(), 'src/components/layout-kit/scroll-region/index.vue')
const sfc = readFileSync(SFC_PATH, 'utf-8')

function styleBlock() {
  const start = sfc.indexOf('<style')
  const open = sfc.indexOf('>', start) + 1
  const end = sfc.indexOf('</style>', open)
  return sfc.slice(open, end)
}

describe('scroll-region/index.vue — gutter default', () => {
  test('the base .scroll-region rule leaves --scroll-gutter at 0', () => {
    const style = styleBlock()
    const base_rule_start = style.indexOf('.scroll-region {')
    const base_rule_end = style.indexOf('}', base_rule_start)
    const base_rule = style.slice(base_rule_start, base_rule_end)

    expect(base_rule).toMatch(/--scroll-gutter:\s*0(px)?;/)
  })
})
