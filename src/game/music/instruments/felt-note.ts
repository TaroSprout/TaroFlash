import { hertzOf } from './pitch'

export const SAMPLE_RATE = 44100

const SECONDS = 4.5
const ATTACK_SECONDS = 0.007
const FADE_SECONDS = 0.4
const PEAK = 0.4
const RING = { seconds: 3.4, key: 50, keys_to_halve: 20, falls: 0.9 }
const OVERTONES = { count: 9, highest: 7000, stretch: 0.0004, detune: 0.0004 }
const STRENGTH = { first: 0.55, falls: 1.9, fades_over: 2600 }
const QUICK = { share: 0.455, rings: 0.35 }
const SLOW = { share: 0.245, rings: 1 }
const HAMMER = { seconds: 0.06, softness: 0.06, loudness: 0.35, rings: 0.014 }

type Tone = { hertz: number; strength: number; rings: number }

export function feltNote(key: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(SECONDS * SAMPLE_RATE)

  for (const tone of tonesOf(key)) addTone(samples, tone)
  addHammer(samples)
  finish(samples)

  return samples
}

function tonesOf(key: number): Tone[] {
  const first_hertz = hertzOf(key)
  const ring = RING.seconds * 2 ** ((RING.key - key) / RING.keys_to_halve)
  const overtones = Array.from({ length: OVERTONES.count }, (_, i) => i + 1)
  const heard = overtones.filter((n) => first_hertz * n < OVERTONES.highest)

  return heard.flatMap((n) => {
    const hertz = first_hertz * n * Math.sqrt(1 + OVERTONES.stretch * n * n)
    const fades = Math.exp((-first_hertz * n) / STRENGTH.fades_over)
    const strength = (STRENGTH.first / n ** STRENGTH.falls) * fades
    const tone = { strength, rings: ring / n ** RING.falls }

    return [
      { ...tone, hertz: hertz * (1 - OVERTONES.detune) },
      { ...tone, hertz: hertz * (1 + OVERTONES.detune) }
    ]
  })
}

function addTone(samples: Float32Array, { hertz, strength, rings }: Tone) {
  const attack = ATTACK_SECONDS * SAMPLE_RATE
  const turn = (2 * Math.PI * hertz) / SAMPLE_RATE
  const quick_fall = Math.exp(-1 / (rings * QUICK.rings * SAMPLE_RATE))
  const slow_fall = Math.exp(-1 / (rings * SLOW.rings * SAMPLE_RATE))
  const swing = 2 * Math.cos(turn)
  let [wave, before] = [0, -Math.sin(turn)]
  let quick = QUICK.share * strength
  let slow = SLOW.share * strength

  for (let i = 0; i < samples.length; i++) {
    samples[i] += wave * (quick + slow) * Math.min(1, i / attack)
    ;[wave, before] = [swing * wave - before, wave]
    quick *= quick_fall
    slow *= slow_fall
  }
}

function addHammer(samples: Float32Array) {
  let felt = 0

  for (let i = 0; i < HAMMER.seconds * SAMPLE_RATE; i++) {
    felt += HAMMER.softness * (Math.random() * 2 - 1 - felt)
    samples[i] += felt * HAMMER.loudness * Math.exp(-i / SAMPLE_RATE / HAMMER.rings)
  }
}

function finish(samples: Float32Array) {
  const fade = FADE_SECONDS * SAMPLE_RATE
  let peak = 0

  for (let i = 0; i < samples.length; i++) {
    samples[i] *= Math.min(1, (samples.length - i) / fade)
    peak = Math.max(peak, samples[i], -samples[i])
  }
  for (let i = 0; i < samples.length; i++) samples[i] *= PEAK / peak
}
