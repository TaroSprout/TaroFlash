import type { StringSwell } from '../note'
import { hertzOf } from './pitch'

type Point = { part: number; value: number }

const LOUDNESS: readonly Point[] = [
  { part: 0, value: 0 },
  { part: 0.2, value: 0.3 },
  { part: 0.45, value: 1 },
  { part: 0.78, value: 0.25 },
  { part: 1, value: 0 }
]
const BRIGHTNESS: readonly Point[] = [
  { part: 0, value: 180 },
  { part: 0.45, value: 620 },
  { part: 1, value: 160 }
]
const TREMBLE: readonly Point[] = [
  { part: 0.2, value: 0 },
  { part: 0.45, value: 7 },
  { part: 1, value: 2 }
]
const TREMBLE_HERTZ = 4.9
const FILTER_Q = 0.3
const STOPS_AFTER = 0.1
const STRINGS = [
  { up: 0, detune: -2, loudness: 0.5 },
  { up: 0, detune: 2, loudness: 0.5 },
  { up: 12, detune: 0, loudness: 0.28 }
]

export function playSwell(swell: StringSwell, to: AudioNode) {
  const { context } = to
  const filter = new BiquadFilterNode(context, { type: 'lowpass', Q: FILTER_Q })
  const bow = new GainNode(context, { gain: 0 })
  const tremble = new OscillatorNode(context, { frequency: TREMBLE_HERTZ })
  const tremble_depth = new GainNode(context, { gain: 0 })

  const loudness = LOUDNESS.map(({ part, value }) => ({ part, value: value * swell.loudness }))
  follow(bow.gain, loudness, swell)
  follow(filter.frequency, BRIGHTNESS, swell)
  follow(tremble_depth.gain, TREMBLE, swell)

  tremble.connect(tremble_depth)
  filter.connect(bow).connect(to)
  sound(tremble, swell)

  for (const string of STRINGS) {
    const frequency = hertzOf(swell.key + string.up)
    const source = new OscillatorNode(context, {
      type: 'sawtooth',
      frequency,
      detune: string.detune
    })
    const gain = new GainNode(context, { gain: string.loudness })

    tremble_depth.connect(source.detune)
    source.connect(gain).connect(filter)
    sound(source, swell)
  }
}

function follow(param: AudioParam, points: readonly Point[], { at, lasts }: StringSwell) {
  const [first, ...rest] = points

  param.setValueAtTime(first.value, at + first.part * lasts)
  for (const { part, value } of rest) param.linearRampToValueAtTime(value, at + part * lasts)
}

function sound(source: OscillatorNode, { at, lasts }: StringSwell) {
  source.start(at)
  source.stop(at + lasts + STOPS_AFTER)
}
