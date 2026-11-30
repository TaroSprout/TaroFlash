import { GLSL_LIB } from './lib'

export const VERTEX_SOURCE = `
attribute vec2 a_pos;

void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const HEADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_res;
uniform float u_dpr;
uniform vec2 u_pointer;
uniform float u_active;
uniform float u_sweep;
uniform vec3 u_base;
uniform vec3 u_highlight;
uniform vec3 u_holo[5];
uniform vec4 u_sheen_col[7];
uniform float u_sheen_pos[7];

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

export function passDefine(pass: string) {
  const name = pass.replace('-', '_').toUpperCase()

  return `#define PASS_${name}`
}

export function fragmentSource(pass: string, body: string) {
  const define = passDefine(pass)

  return [define, HEADER, GLSL_LIB, body, MAIN].join('\n')
}
