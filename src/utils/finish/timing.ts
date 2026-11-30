export type BezierCurve = readonly [number, number, number, number]

export type SweepTiming = { duration: number; ease: BezierCurve; rest: number }

export const SWEEP_REST = 1.35

export const SWEEP_EASE: BezierCurve = [0.45, 0, 0.25, 1]

export function clamp01(value: number) {
  const floored = Math.max(0, value)

  return Math.min(1, floored)
}

function bezierAt(t: number, a: number, b: number) {
  const u = 1 - t

  return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t
}

function solveBezier(x: number, x1: number, x2: number) {
  let lo = 0
  let hi = 1

  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2
    const below = bezierAt(mid, x1, x2) < x
    lo = below ? mid : lo
    hi = below ? hi : mid
  }

  return (lo + hi) / 2
}

export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  return (x: number) => {
    const clamped = clamp01(x)
    const t = solveBezier(clamped, x1, x2)

    return bezierAt(t, y1, y2)
  }
}

export function sweepAt(elapsed: number | null, delay: number, timing: SweepTiming) {
  if (elapsed === null) return timing.rest

  const progress = clamp01((elapsed - delay) / timing.duration)
  const ease = cubicBezier(...timing.ease)

  return -timing.rest + 2 * timing.rest * ease(progress)
}

export function seconds(css_time: string) {
  const value = parseFloat(css_time)

  if (Number.isNaN(value)) return 0

  return css_time.trim().endsWith('ms') ? value / 1000 : value
}
