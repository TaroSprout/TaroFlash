import type { PianoNote } from '../note'
import { clipOf, playClip } from './clip'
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
  const clip = clipOf(samples)
  prepared.set(key, clip)
}

export function playPiano(note: PianoNote, to: AudioNode) {
  const clip = prepared.get(note.key)
  playClip(clip, note, to)
}
