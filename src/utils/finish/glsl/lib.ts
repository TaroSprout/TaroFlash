export const GLSL_LIB = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 hash2(vec2 p) {
  float n = hash(p);
  return vec2(n, hash(p + n + 17.0));
}

float linearT(vec2 p, vec2 box, float deg) {
  float a = radians(deg);
  vec2 d = vec2(sin(a), -cos(a));
  float len = abs(box.x * d.x) + abs(box.y * d.y);
  return dot(p - box * 0.5, d) / len + 0.5;
}

vec3 screen(vec3 b, vec3 s) {
  return 1.0 - (1.0 - b) * (1.0 - clamp(s, 0.0, 1.0));
}

vec4 sheenRamp(float t) {
  vec4 c = u_sheen_col[0];
  for (int i = 0; i < SHEEN_SLOTS - 1; i++) {
    float a = u_sheen_pos[i];
    float b = u_sheen_pos[i + 1];
    c = mix(c, u_sheen_col[i + 1], clamp((t - a) / max(b - a, 0.0001), 0.0, 1.0));
  }
  return c;
}

vec3 sweepGlow(vec2 p) {
  vec2 q = p - vec2(u_sweep * u_res.x, 0.0);
  if (q.x < 0.0 || q.x > u_res.x) return vec3(0.0);
  return sheenRamp(linearT(q, u_res, SHEEN_ANGLE)).rgb;
}

vec4 tintLayer(vec3 col, float strength) {
  float a = clamp(strength, 0.0, 1.0);
  return vec4(col * a, a);
}

vec4 glowLayer(vec3 glow) {
  vec3 k = clamp(glow, 0.0, 1.0);
  return vec4(k, max(max(k.r, k.g), k.b));
}

vec3 baseFace(vec3 l) {
  return u_base * (0.96 + 0.06 * l.z);
}

float gauss(float x, float c, float w, float k) {
  float d = (x - c) / w;
  return k * exp(-d * d);
}

vec2 heroField(vec2 uv, float aspect, vec2 view) {
  float s = uv.x * aspect * 0.8 + uv.y * 0.6 + dot(view, vec2(0.9, 0.45));
  return vec2(gauss(s, 0.55, 0.2, 1.0), s * 1.1);
}

vec3 sparkH(vec2 view) {
  return normalize(vec3(view * 0.35, 1.0));
}
`
