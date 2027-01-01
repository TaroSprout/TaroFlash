import type { PianoNote, PianoTone } from '../note'
import { clipOf, playClip } from './clip'
import type { PianoSamples } from './piano-worker'
import PianoWorker from './piano-worker.ts?worker'

const prepared = new Map<string, AudioBuffer>()

export function preparePiano(tones: readonly PianoTone[]): Promise<void> {
  const named = tones.map((tone) => [nameOf(tone), tone] as const)
  const unprepared = named.filter(([name]) => !prepared.has(name))
  const missing = new Map(unprepared)

  if (missing.size === 0) return Promise.resolve()

  const asked = [...missing.values()]
  const worker = new PianoWorker()

  return new Promise<void>((resolve, reject) => {
    worker.onerror = ({ message }) => {
      const error = new Error(message)
      reject(error)
    }
    worker.onmessage = ({ data }: MessageEvent<PianoSamples>) => {
      const name = nameOf(data)
      keep(data)
      missing.delete(name)
      if (missing.size === 0) resolve()
    }
    worker.postMessage(asked)
  }).finally(() => worker.terminate())
}

function nameOf({ key, ring }: PianoTone): string {
  return `${key}@${ring}`
}

function keep({ samples, ...tone }: PianoSamples) {
  const name = nameOf(tone)
  const clip = clipOf(samples)
  prepared.set(name, clip)
}

export function playPiano(note: PianoNote, to: AudioNode) {
  const name = nameOf(note)
  const clip = prepared.get(name)
  playClip(clip, note, to)
}
