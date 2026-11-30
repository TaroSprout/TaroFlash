import { describe, test, expect } from 'vite-plus/test'
import { BLEND_CLASSES, FINISHES, finishPasses } from '@/utils/finish'
import { fragmentSource } from '@/utils/finish/glsl/prelude'
import { TOKENS } from './fakes'

const NAMES = Object.keys(FINISHES)

function colours() {
  return Object.fromEntries(Object.keys(TOKENS).map((name) => [name, [0.5, 0.5, 0.5]]))
}

describe('FINISHES', () => {
  test('ships plain, foil and holo with the approved passes', () => {
    expect(finishPasses('plain')).toEqual(['base', 'screen'])
    expect(finishPasses('foil')).toEqual(['base', 'multiply', 'screen'])
    expect(finishPasses('holo')).toEqual(['base', 'soft-light', 'color', 'screen'])
  })

  test.each(NAMES)('%s maps every light pass to a blend class', (name) => {
    FINISHES[name].lights.forEach((light) => {
      expect(BLEND_CLASSES[light.pass]).toMatch(/^mix-blend-/)
      expect(light.scale).toBeGreaterThan(0)
    })
  })

  test.each(NAMES)('%s lists only --finish-* tokens, base first', (name) => {
    const { tokens } = FINISHES[name]

    expect(tokens[0]).toBe('--finish-base')
    tokens.forEach((token) => expect(token).toMatch(/^--finish-/))
  })

  test.each(NAMES)('%s turns its tokens into uniforms of the declared lengths', (name) => {
    const uniforms = FINISHES[name].uniforms(colours())

    expect(uniforms.u_base).toHaveLength(3)
    expect(uniforms.u_highlight).toHaveLength(3)
    expect(uniforms.u_holo).toHaveLength(15)
    expect(uniforms.u_sheen_col).toHaveLength(28)
    expect(uniforms.u_sheen_pos).toHaveLength(7)
  })

  test('holo feeds its iris tokens to the iridescent ramp', () => {
    const uniforms = FINISHES.holo.uniforms(colours())

    expect(Array.from(uniforms.u_holo)).toEqual(Array(15).fill(0.5))
  })
})

describe('fragmentSource', () => {
  test('opens with the pass define so each pass compiles its own program', () => {
    const source = fragmentSource('soft-light', FINISHES.holo.glsl)

    expect(source.startsWith('#define PASS_SOFT_LIGHT')).toBe(true)
    expect(source).toContain('vec4 shade(')
  })
})
