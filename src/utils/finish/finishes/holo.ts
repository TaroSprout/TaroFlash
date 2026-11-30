import { SWEEP_EASE, SWEEP_REST } from '../timing'
import type { TokenColors } from '../tokens'
import { FACE_LAYER, GLIDE_LAYER, HUE_SHIFT_LAYER, OVERLAY_LAYER, sheenLayer } from './fallback'
import { PALETTE } from './palette'
import { SURFACE_UNIFORMS, surfaceValues } from './sheen'
import { defineFinish, pick, type SheenSpec } from './spec'

const TOKENS = [PALETTE.base, PALETTE.highlight, ...PALETTE.iris]

const SHEEN: SheenSpec = {
  tokens: PALETTE.iris,
  alpha: 0.45,
  stops: [0.22, 0.34, 0.42, 0.5, 0.58, 0.66, 0.78]
}

const UNIFORMS = {
  ...SURFACE_UNIFORMS,
  u_highlight: { type: 'vec3' },
  u_holo: { type: 'vec3', size: 5 }
} as const

const GLSL = `
const float TINT_REST = 0.24;
const float WASH_REST = 0.08;
const float SOFT_REST = 0.22;
const float FACET_CELL = 20.0;
const float FACET_JITTER = 1.0;
const float FACET_WEIGHT = 0.35;
const float FACET_HUE = 0.35;

vec3 holoRamp(float t) {
  float s = fract(t) * 5.0;
  vec3 c = u_holo[0];
  for (int i = 0; i < 4; i++) {
    c = mix(c, u_holo[i + 1], clamp(s - float(i), 0.0, 1.0));
  }
  return mix(c, u_holo[0], clamp(s - 4.0, 0.0, 1.0));
}

vec3 holoFilm(float s) {
  vec3 film = 0.5 + 0.5 * cos(TAU * (s * 0.5 + vec3(0.0, 0.33, 0.67)));
  return mix(film, holoRamp(s * 0.25), 0.6);
}

vec2 facetAt(vec2 p) {
  vec2 q = p / u_dpr / FACET_CELL;
  vec2 base = floor(q);
  vec2 best = base;
  float nearest = 1e9;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = base + vec2(float(i), float(j));
      vec2 seed = c + 0.5 + (hash2(c + 11.3) - 0.5) * FACET_JITTER;
      vec2 d = q - seed;
      float power = dot(d, d) - hash(c + 6.1) * FACET_WEIGHT;
      if (power < nearest) {
        nearest = power;
        best = c;
      }
    }
  }
  return hash2(best + 17.1);
}

vec3 facetGlint(vec3 irid, vec2 g, vec2 view) {
  vec3 n = normalize(vec3(g * 0.3, 1.0));
  float lit = pow(max(dot(n, sparkH(view)), 0.0), 40.0) * SPECK_REST;
  return mix(irid, u_highlight, 0.3) * lit;
}

vec3 holoIrid(vec2 p, vec2 field, vec2 view, out vec2 g) {
  vec2 facet = facetAt(p);
  g = facet * 2.0 - 1.0;
  float shift = (facet.x - 0.5) * FACET_HUE + dot(g, view) * 0.6;
  return holoFilm(field.y + shift);
}
`

const IRID = `
  vec2 field = heroField(uv, aspect, view);
  vec2 g;
  vec3 irid = holoIrid(p, field, view, g);
`

const SOFT_LIGHT = `${IRID}
  return tintLayer(irid, SOFT_REST);
`

const COLOR = `${IRID}
  return tintLayer(irid, TINT_REST * field.x + WASH_REST);
`

const SCREEN = `${IRID}
  vec3 c = irid * field.x * 0.38;
  c = screen(c, facetGlint(irid, g, view) * 0.6);
  return glowLayer(screen(c, sweepGlow(p)));
`

const SHEEN_LAYER = sheenLayer(SHEEN)

function values(colours: TokenColors) {
  const [base, highlight] = pick(colours, TOKENS)
  const holo = pick(colours, PALETTE.iris).flat()
  const surface = surfaceValues(base, SHEEN, colours)

  return {
    ...surface,
    u_highlight: new Float32Array(highlight),
    u_holo: new Float32Array(holo)
  }
}

export const HOLO = defineFinish({
  tone: { webgl: 'paper', css: 'holo' },
  tokens: TOKENS,
  sweep: { duration: 1.6, ease: SWEEP_EASE, rest: SWEEP_REST },
  sheen: SHEEN,
  uniforms: UNIFORMS,
  values,
  glsl: GLSL,
  base: 'return vec4(baseFace(l), 1.0);',
  lights: [
    { pass: 'soft-light', scale: 1, glsl: SOFT_LIGHT },
    { pass: 'color', scale: 1, glsl: COLOR },
    { pass: 'screen', scale: 1, glsl: SCREEN }
  ],
  fallback: [FACE_LAYER, HUE_SHIFT_LAYER, OVERLAY_LAYER, GLIDE_LAYER, SHEEN_LAYER]
})
