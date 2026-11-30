import type { TokenColors } from '../tokens'
import { pick, premultiply, sheenRow, tokenRange, toUniforms, type FinishSpec } from './sheen'

const SHEEN_TOKENS = tokenRange('--finish-sheen', 4)
const TOKENS = ['--finish-base', '--finish-highlight', ...SHEEN_TOKENS]

const STOPS = [0.22, 0.34, 0.44, 0.52, 0.62, 0.78, 0.78]

const GLSL = `
const float FOIL_SPECKS = 0.6;
const float REFRACTOR_PITCH = 3.0;
const float REFRACTOR_BANDS = 2.2;
const float REFRACTOR_BAND_SHARP = 5.0;
const float REFRACTOR_VIEW_SLIDE = 0.9;
const float REFRACTOR_HUE_SPREAD = 1.3;
const float REFRACTOR_SAT = 0.38;
const float REFRACTOR_SILVER = 0.07;
const float REFRACTOR_COLOR = 0.26;
const float REFRACTOR_LINE_DEPTH = 0.3;
const float REFRACTOR_SHADE_DEPTH = 0.035;

vec2 refractorCentre() {
  vec2 css = u_res / u_dpr;
  return vec2(-0.35 * css.x, 1.25 * css.y);
}

float refractorLine(vec2 p) {
  float r = length(p / u_dpr - refractorCentre());
  return 0.5 + 0.5 * cos(TAU * r / REFRACTOR_PITCH);
}

vec3 refractorGlow(vec2 p, vec2 view) {
  vec2 css = u_res / u_dpr;
  vec2 d = p / u_dpr - refractorCentre();
  float r = length(d) / length(css);
  vec2 dir = d / max(length(d), 0.0001);
  float s = r * REFRACTOR_BANDS + dot(view, dir) * REFRACTOR_VIEW_SLIDE;
  float band = pow(0.5 + 0.5 * cos(TAU * s), REFRACTOR_BAND_SHARP);
  float hue = s * REFRACTOR_HUE_SPREAD + dot(view, vec2(0.35, 0.2));
  vec3 spectrum = 0.5 + 0.5 * cos(TAU * (hue + vec3(0.0, 0.33, 0.67)));
  float luma = dot(spectrum, vec3(0.299, 0.587, 0.114));
  vec3 tint = mix(u_highlight, mix(vec3(luma), spectrum, REFRACTOR_SAT) + 0.25, 0.75);
  float line = 1.0 - REFRACTOR_LINE_DEPTH + REFRACTOR_LINE_DEPTH * refractorLine(p);
  float sheen = REFRACTOR_SILVER * (0.6 + 0.4 * band);
  return (u_highlight * sheen + tint * band * REFRACTOR_COLOR) * line * SPECK_REST * 1.8;
}

float grainShade(vec2 p) {
  float grain = hash(floor(p / u_dpr / 1.5)) - 0.5;
  float lines = 1.0 + REFRACTOR_SHADE_DEPTH * (refractorLine(p) - 0.5);
  return (1.0 + grain * 0.05) * lines;
}

vec3 prismSpecks(vec2 p, vec2 view) {
  vec2 cell = floor(p / u_dpr / 2.5);
  vec2 g = hash2(cell) * 2.0 - 1.0;
  vec3 n = normalize(vec3(g * 0.3, 1.0));
  float lit = pow(max(dot(n, sparkH(view)), 0.0), 120.0) * SPECK_REST;
  float hue = hash(cell + 7.3) + dot(view, vec2(0.7, 0.45)) * 1.5 + dot(g, view) * 0.8;
  vec3 spectrum = 0.5 + 0.5 * cos(TAU * (hue + vec3(0.0, 0.33, 0.67)));
  return spectrum * lit;
}

vec4 shade(vec2 p, vec2 uv, float aspect, vec2 view, vec3 l) {
#if defined(PASS_BASE)
  return vec4(clamp(baseFace(l) * max(grainShade(p), 1.0), 0.0, 1.0), 1.0);
#elif defined(PASS_MULTIPLY)
  return vec4(vec3(min(grainShade(p), 1.0)), 1.0);
#else
  float strip = heroField(uv, aspect, view).x;
  vec3 c = u_highlight * strip * 0.38;
  c = screen(c, refractorGlow(p, view));
  c = screen(c, prismSpecks(p, view) * FOIL_SPECKS);
  return glowLayer(screen(c, sweepGlow(p)));
#endif
}
`

function uniforms(colours: TokenColors) {
  const [base, highlight] = pick(colours, TOKENS)
  const washes = pick(colours, SHEEN_TOKENS)
  const inner = washes.map((wash) => premultiply(wash, 0.45))
  const sheen = sheenRow(inner, STOPS.length)

  return toUniforms({ base, highlight, sheen, stops: STOPS })
}

export const FOIL: FinishSpec = {
  lights: [
    { pass: 'multiply', scale: 1 },
    { pass: 'screen', scale: 1 }
  ],
  tokens: TOKENS,
  sweep_duration: 1.6,
  glsl: GLSL,
  uniforms
}
