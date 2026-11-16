import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test'
import plugin from '../../../../scripts/lint-rules/compositor-only.js'

const rule = plugin.rules['no-layout-tween']

let dir

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'compositor-only-'))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

function lint(source, { filename = join(dir, 'motion.ts') } = {}) {
  mkdirSync(dirname(filename), { recursive: true }) // Runs the rule against source written to a real file — it reads from disk.
  writeFileSync(filename, source)
  const reports = []
  const listeners = rule.create({ filename, report: (r) => reports.push(r) })
  listeners.Program?.()
  return reports
}

describe('compositor-only/no-layout-tween', () => {
  test('flags gsap.to with a forbidden layout key', () => {
    const reports = lint(`gsap.to(el, { height: 10, duration: 1 })`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'height'")
  })

  test('flags gsap.from with a forbidden layout key', () => {
    const reports = lint(`gsap.from(el, { width: 0, duration: 1 })`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'width'")
  })

  test('flags gsap.fromTo with a forbidden filter key', () => {
    const reports = lint(`gsap.fromTo(el, { filter: 'blur(4px)' }, { filter: 'blur(0)' })`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'filter'")
  })

  test('ignores gsap.set, an instant write rather than a tween', () => {
    const reports = lint(`gsap.set(el, { height: 10 })`)
    expect(reports).toHaveLength(0)
  })

  test('ignores Array.from, which merely shares the method name', () => {
    const reports = lint(`Array.from(items, (x) => ({ height: x }))`)
    expect(reports).toHaveLength(0)
  })

  test('resolves a call chained off gsap.timeline()', () => {
    const reports = lint(`
      gsap
        .timeline({ onComplete: cleanup })
        .to(el, { height: 10, duration: 1 }, 0)
    `)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'height'")
  })

  test('a sentence-ending period in a preceding comment never reads as a chain dot', () => {
    const reports = lint(`
      // One timeline, so the release waits for whichever tween runs longer.
      gsap
        .timeline({ onComplete: cleanup })
        .to(el, { height: 10, duration: 1 }, 0)
    `)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'height'")
  })

  test('exempts the stage primitive, the one allowed route for layout motion', () => {
    const filename = join(dir, 'components', 'layout-kit', 'stage', 'use-stage-height.ts')
    const reports = lint(`ctx.tl.fromTo(node, { height: from }, { height: target, duration: 1 })`, {
      filename
    })
    expect(reports).toHaveLength(0)
  })

  test('flags a Web Animations animate() whose keyframe object names a layout key', () => {
    const reports = lint(`el.animate({ height: ['0px', '40px'] }, { duration: 200 })`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'height'")
    expect(reports[0].message).toContain('animate()')
  })

  test('flags a Web Animations animate() whose keyframe array names a layout key', () => {
    const reports = lint(`el.animate([{ width: '0px' }, { width: '40px' }], 200)`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'width'")
  })

  test('flags animate() on any receiver, not only a GSAP-looking one', () => {
    const reports = lint(`this.panel.value.animate([{ opacity: 0 }, { marginTop: '8px' }], 200)`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'marginTop'")
  })

  test('allows animate() keyframes on transform and opacity', () => {
    const reports = lint(
      `el.animate([{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1 }], 200)`
    )
    expect(reports).toHaveLength(0)
  })

  test('reads only the keyframes of animate(), never its timing options', () => {
    const reports = lint(
      `el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, width: 1 })`
    )
    expect(reports).toHaveLength(0)
  })

  test('flags gsap.quickTo on a layout property', () => {
    const reports = lint(`const to = gsap.quickTo(el, 'height', { duration: 0.2 })`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'height'")
    expect(reports[0].message).toContain('quickTo()')
  })

  test('flags gsap.quickSetter on a layout property', () => {
    const reports = lint(`const set = gsap.quickSetter(el, "left", 'px')`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'left'")
    expect(reports[0].message).toContain('quickSetter()')
  })

  test('allows quickTo and quickSetter on a transform property', () => {
    const reports = lint(`
      const toX = gsap.quickTo(el, 'x', { duration: 0.2 })
      const setY = gsap.quickSetter(el, 'y', 'px')
    `)
    expect(reports).toHaveLength(0)
  })

  test('ignores a quickTo call that does not hang off gsap', () => {
    const reports = lint(`thing.quickTo(el, 'height')`)
    expect(reports).toHaveLength(0)
  })

  test('flags animate() keyframes whose layout key is quoted', () => {
    const reports = lint(`el.animate({ 'height': ['0px', '40px'] }, 200)`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'height'")
  })

  test('flags gsap.quickSetter on a dashed layout property', () => {
    const reports = lint(`const set = gsap.quickSetter(el, 'margin-left', 'px')`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'margin-left'")
  })

  test('flags a quoted dashed layout key in a gsap.to vars object', () => {
    const reports = lint(`gsap.to(el, { 'margin-top': 4 })`)
    expect(reports).toHaveLength(1)
    expect(reports[0].message).toContain("'margin-top'")
  })

  test('allows a quoted compositor key beside an unquoted one', () => {
    const reports = lint(`gsap.to(el, { x: 4, 'opacity': 1 })`)
    expect(reports).toHaveLength(0)
  })

  test('reports the line and column of the offending key in a ts file', () => {
    const reports = lint(`const a = 1\ngsap.to(el, { height: 10 })`)
    expect(reports[0].loc.line).toBe(2)
    expect(reports[0].loc.column).toBe(14)
    expect(reports[0].message).toContain('Line 2:')
  })

  test('a vue file reports at the top of the file with the real line in the message', () => {
    const filename = join(dir, 'panel.vue')
    const reports = lint(`const a = 1\nel.animate({ height: [0, 1] }, 200)`, { filename })
    expect(reports[0].loc).toEqual({ line: 1, column: 0 })
    expect(reports[0].message).toContain('Line 2:')
  })
})
