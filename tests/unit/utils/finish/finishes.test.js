import { describe, test, expect, vi } from 'vite-plus/test'
import { BLEND_CLASSES, FINISHES, fallbackAt, finishPasses, sweepStyle } from '@/utils/finish'
import { passBody } from '@/utils/finish/finishes'
import { SHEEN_SLOTS, sheenFits, sheenGradient } from '@/utils/finish/finishes/sheen'
import { misfitUniforms, uniformLength } from '@/utils/finish/finishes/spec'
import { fragmentSource, undeclaredUniforms } from '@/utils/finish/glsl/prelude'
import { GLSL_LIB } from '@/utils/finish/glsl/lib'
import { TOKENS } from './fakes'

vi.mock('@/utils/throw-in-dev', () => ({
  throwInDev: (message) => {
    throw new Error(message)
  }
}))

const NAMES = Object.keys(FINISHES)

function colours() {
  return Object.fromEntries(Object.keys(TOKENS).map((name) => [name, [0.5, 0.5, 0.5]]))
}

function shaderOf(name, pass) {
  const spec = FINISHES[name]

  return [GLSL_LIB, spec.glsl, passBody(spec, pass)].join('\n')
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

  test.each(NAMES)('%s declares each light pass once', (name) => {
    const passes = finishPasses(name)

    expect(new Set(passes).size).toBe(passes.length)
  })

  test.each(NAMES)('%s lists only --finish-* tokens, base first', (name) => {
    const { tokens } = FINISHES[name]

    expect(tokens[0]).toBe('--finish-base')
    tokens.forEach((token) => expect(token).toMatch(/^--finish-/))
  })

  test.each(NAMES)('%s fills every uniform it declares at the declared length', (name) => {
    const spec = FINISHES[name]
    const values = spec.values(colours())

    expect(misfitUniforms(spec, values)).toEqual([])
    expect(Object.keys(values).sort()).toEqual(Object.keys(spec.uniforms).sort())
  })

  test('holo feeds its iris tokens to the iridescent ramp', () => {
    const values = FINISHES.holo.values(colours())

    expect(Array.from(values.u_holo)).toEqual(Array(15).fill(0.5))
  })

  test.each(NAMES)('%s sheen fits the shared sheen ramp', (name) => {
    expect(sheenFits(FINISHES[name].sheen)).toBe(true)
  })

  test('pads the foil sheen ramp with clear stops at its tail', () => {
    const values = FINISHES.foil.values(colours())

    expect(Array.from(values.u_sheen_pos)).toEqual(
      [0.22, 0.34, 0.44, 0.52, 0.62, 0.78, 0.78].map(Math.fround)
    )
    expect(Array.from(values.u_sheen_col.slice(20))).toEqual(Array(8).fill(0))
    expect(values.u_sheen_col).toHaveLength(SHEEN_SLOTS * 4)
  })
})

describe('pass coverage', () => {
  test.each(NAMES.flatMap((name) => finishPasses(name).map((pass) => [name, pass])))(
    '%s:%s has its own shade body',
    (name, pass) => {
      expect(passBody(FINISHES[name], pass)).toEqual(expect.stringContaining('return'))
    }
  )

  test.each(NAMES)('%s branches on no pass define', (name) => {
    const spec = FINISHES[name]
    const sources = [spec.glsl, spec.base, ...spec.lights.map((light) => light.glsl)]

    sources.forEach((source) => expect(source).not.toMatch(/PASS_/))
  })

  test('a pass a finish does not declare has no body', () => {
    expect(passBody(FINISHES.plain, 'multiply')).toBeNull()
  })

  test.each(NAMES.flatMap((name) => finishPasses(name).map((pass) => [name, pass])))(
    '%s:%s reads only uniforms it declares',
    (name, pass) => {
      expect(undeclaredUniforms(FINISHES[name], shaderOf(name, pass))).toEqual([])
    }
  )
})

describe('fragmentSource', () => {
  test('declares the finish uniforms and wraps the pass body in shade()', () => {
    const source = fragmentSource(FINISHES.holo, 'return vec4(1.0);')

    expect(source).toContain('uniform vec3 u_holo[5];')
    expect(source).toContain('uniform vec4 u_sheen_col[7];')
    expect(source).toMatch(/vec4 shade\([^)]*\) \{\nreturn vec4\(1\.0\);\n\}/)
  })

  test('throws in dev when a body reads an undeclared uniform', () => {
    expect(() => fragmentSource(FINISHES.plain, 'return vec4(u_holo[0], 1.0);')).toThrow(/u_holo/)
  })
})

describe('uniformLength', () => {
  test('multiplies components by array size', () => {
    expect(uniformLength({ type: 'vec4', size: 7 })).toBe(28)
    expect(uniformLength({ type: 'float' })).toBe(1)
  })
})

describe('css fallback', () => {
  test('plain sweeps a single spark band', () => {
    expect(sheenGradient(FINISHES.plain.sheen)).toBe(
      'linear-gradient(115deg, transparent 34%, color-mix(in srgb, var(--finish-spark) 60%, transparent) 48%, transparent 62%)'
    )
  })

  test('holo sweeps its iris tokens at its stops', () => {
    expect(sheenGradient(FINISHES.holo.sheen)).toBe(
      'linear-gradient(115deg, transparent 22%, ' +
        [34, 42, 50, 58, 66]
          .map((stop, i) => `color-mix(in srgb, var(--finish-iris-${i}) 45%, transparent) ${stop}%`)
          .join(', ') +
        ', transparent 78%)'
    )
  })

  test.each([
    ['plain', [], [], ['sheen']],
    ['foil', ['face', 'overlay'], ['glide'], ['sheen']],
    ['holo', ['face', 'hue-shift', 'overlay'], ['glide'], ['sheen']]
  ])('%s places its fallback layers around the ground and content', (name, below, above, top) => {
    const names = (place) => fallbackAt(name, place).map((layer) => layer.name)

    expect(names('below-ground')).toEqual(below)
    expect(names('above-ground')).toEqual(above)
    expect(names('above-content')).toEqual(top)
  })

  test.each([
    ['plain', '1.1s'],
    ['foil', '1.6s'],
    ['holo', '1.6s']
  ])('%s times its css sweep from the spec', (name, duration) => {
    expect(sweepStyle(name)).toEqual({
      '--finish-sweep-duration': duration,
      '--finish-sweep-ease': 'cubic-bezier(0.45, 0, 0.25, 1)',
      '--finish-sweep-rest': '135%'
    })
  })

  test.each([
    ['plain', 'paper'],
    ['foil', 'foil'],
    ['holo', 'holo']
  ])('%s wears paper under webgl and its %s tone in css', (name, css) => {
    expect(FINISHES[name].tone).toEqual({ webgl: 'paper', css })
  })
})
