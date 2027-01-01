import type { Layer } from './note'

const FULL_LEVEL = 80
const LEVEL_CURVE = 1.6
const LAYER_TRIM: Readonly<Record<Layer, number>> = { strings: 0.5, piano: 0.8, tune: 0.9 }
const LIMITER = { threshold: -10, ratio: 8, attack: 0.004, release: 0.25 }
const ECHO = { seconds: 2.8, loudness: 0.5, attack: 0.012, bright: 0.5, darkens: 0.42, falls: 3 }
const FADE_OUT = 0.5
const SILENT_AFTER_MS = 6000

type Levels = Readonly<Record<Layer, number>>
let echo_made: AudioBuffer | undefined

export type Mixer = ReturnType<typeof createMixer>

export function createMixer(context: AudioContext, levels: Levels) {
  const buffer = echoOf(context)
  const limiter = new DynamicsCompressorNode(context, LIMITER)
  const echo = new ConvolverNode(context, { buffer })
  const echo_gain = new GainNode(context, { gain: ECHO.loudness })
  const fader = new GainNode(context)

  limiter.connect(context.destination)
  fader.connect(limiter)
  fader.connect(echo).connect(echo_gain).connect(limiter)

  const layers: Record<Layer, GainNode> = {
    strings: layerInput('strings'),
    piano: layerInput('piano'),
    tune: layerInput('tune')
  }

  function layerInput(layer: Layer): GainNode {
    const gain = (levels[layer] / FULL_LEVEL) ** LEVEL_CURVE * LAYER_TRIM[layer]
    const input = new GainNode(context, { gain })

    input.connect(fader)

    return input
  }

  function fadeOut() {
    fader.gain.setTargetAtTime(0, context.currentTime, FADE_OUT)
    setTimeout(disconnect, SILENT_AFTER_MS)
  }

  function disconnect() {
    for (const node of [fader, echo, echo_gain, limiter]) node.disconnect()
  }

  return { context, layers, fadeOut }
}

function echoOf({ sampleRate }: AudioContext): AudioBuffer {
  if (echo_made?.sampleRate === sampleRate) return echo_made

  const length = Math.floor(ECHO.seconds * sampleRate)
  const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate })

  for (const side of [0, 1]) {
    const samples = buffer.getChannelData(side)
    fillEcho(samples, ECHO.attack * sampleRate)
  }

  echo_made = buffer

  return buffer
}

function fillEcho(samples: Float32Array, attack: number) {
  let soft = 0

  for (let i = 0; i < samples.length; i++) {
    const part = i / samples.length
    soft += (ECHO.bright - ECHO.darkens * part) * (Math.random() * 2 - 1 - soft)
    samples[i] = soft * (1 - part) ** ECHO.falls * Math.min(1, i / attack)
  }
}
