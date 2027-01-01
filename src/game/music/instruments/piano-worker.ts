import { feltNote } from './felt-note'

export type PianoSamples = { key: number; samples: Float32Array<ArrayBuffer> }

type Scope = {
  onmessage: ((event: MessageEvent<readonly number[]>) => void) | null
  postMessage(message: PianoSamples, transfer: Transferable[]): void
}

const scope = self as unknown as Scope

scope.onmessage = ({ data: keys }) => {
  for (const key of keys) {
    const samples = feltNote(key)
    scope.postMessage({ key, samples }, [samples.buffer])
  }
}
