import type { PianoNote } from '../note'
import { SAMPLE_RATE } from './felt-note'
import type { PianoSamples } from './piano-worker'
import PianoWorker from './piano-worker.ts?worker'

const prepared = new Map<number, AudioBuffer>()

export function preparePiano(keys: readonly number[]): Promise<void> {
  const unprepared = keys.filter((key) => !prepared.has(key))
  const missing = new Set(unprepared)

  if (missing.size === 0) return Promise.resolve()

  const worker = new PianoWorker()

  return new Promise<void>((resolve, reject) => {
    worker.onerror = ({ message }) => {
      const error = new Error(message)
      reject(error)
    }
    worker.onmessage = ({ data }: MessageEvent<PianoSamples>) => {
      keep(data)
      missing.delete(data.key)
      if (missing.size === 0) resolve()
    }
    worker.postMessage([...missing])
  }).finally(() => worker.terminate())
}

function keep({ key, samples }: PianoSamples) {
  const buffer = new AudioBuffer({ length: samples.length, sampleRate: SAMPLE_RATE })

  buffer.copyToChannel(samples, 0)
  prepared.set(key, buffer)
}

export function playPiano({ key, at, loudness, pan }: PianoNote, to: AudioNode) {
  const { context } = to
  const buffer = prepared.get(key)
  const source = new AudioBufferSourceNode(context, { buffer })
  const gain = new GainNode(context, { gain: loudness })
  const panner = new StereoPannerNode(context, { pan })

  source.connect(gain).connect(panner).connect(to)
  source.start(at)
}
