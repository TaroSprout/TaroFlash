import { throwInDev } from '@/utils/throw-in-dev'
import { SHEEN_ANGLE, SHEEN_SLOTS } from '../finishes/sheen'
import { uniformDeclaration, type FinishSpec } from '../finishes/spec'
import { GLSL_LIB } from './lib'

export const VERTEX_SOURCE = `
attribute vec2 a_pos;

void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

export const FRAME_UNIFORMS = ['u_res', 'u_dpr', 'u_pointer', 'u_active', 'u_sweep'] as const

const HEADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

#define SHEEN_SLOTS ${SHEEN_SLOTS}
#define SHEEN_ANGLE ${SHEEN_ANGLE.toFixed(1)}

uniform vec2 u_res;
uniform float u_dpr;
uniform vec2 u_pointer;
uniform float u_active;
uniform float u_sweep;

const float TAU = 6.2831853;
const vec2 REST_LIGHT = vec2(0.22, 0.12);
const float SPECK_REST = 0.55;
`

const MAIN = `
void main() {
  vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  vec2 uv = p / u_res;
  float aspect = u_res.x / u_res.y;
  vec2 view = (u_pointer - 0.5) * 2.0 * u_active;
  vec2 light = mix(REST_LIGHT, u_pointer, u_active);
  vec3 l = normalize(vec3((light - uv) * vec2(aspect, 1.0), 0.45));

  gl_FragColor = shade(p, uv, aspect, view, l);
}
`

const UNIFORM_REFERENCE = /\bu_[a-z_]+\b/g

function declarations(spec: FinishSpec) {
  const entries = Object.entries(spec.uniforms)

  return entries.map(([name, decl]) => uniformDeclaration(name, decl)).join('\n')
}

function shadeFunction(body: string) {
  return `vec4 shade(vec2 p, vec2 uv, float aspect, vec2 view, vec3 l) {\n${body}\n}`
}

export function undeclaredUniforms(spec: FinishSpec, source: string) {
  const names = Object.keys(spec.uniforms)
  const declared = new Set<string>([...FRAME_UNIFORMS, ...names])
  const matches = source.match(UNIFORM_REFERENCE) ?? []
  const referenced = new Set(matches)

  return [...referenced].filter((name) => !declared.has(name))
}

export function fragmentSource(spec: FinishSpec, body: string) {
  const shaded = [GLSL_LIB, spec.glsl, shadeFunction(body)].join('\n')
  const missing = undeclaredUniforms(spec, shaded)

  if (missing.length > 0) throwInDev(`finish shader reads undeclared uniforms: ${missing}`)

  return [HEADER, declarations(spec), shaded, MAIN].join('\n')
}
