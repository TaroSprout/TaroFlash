import type { PianoTone } from '../note'
import { feltNote } from './felt-note'

export type PianoSamples = PianoTone & { samples: Float32Array<ArrayBuffer> }

type Scope = {
  onmessage: ((event: MessageEvent<readonly PianoTone[]>) => void) | null
  postMessage(message: PianoSamples, transfer: Transferable[]): void
}

const scope = self as unknown as Scope

scope.onmessage = ({ data: tones }) => {
  for (const tone of tones) {
    const samples = feltNote(tone)
    scope.postMessage({ ...tone, samples }, [samples.buffer])
  }
}
