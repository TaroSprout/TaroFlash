import { SAMPLE_RATE } from './samples'

type Strike = { at: number; loudness: number; pan: number }

export function clipOf(samples: Float32Array<ArrayBuffer>): AudioBuffer {
  const clip = new AudioBuffer({ length: samples.length, sampleRate: SAMPLE_RATE })

  clip.copyToChannel(samples, 0)

  return clip
}

export function playClip(
  clip: AudioBuffer | undefined,
  { at, loudness, pan }: Strike,
  to: AudioNode
) {
  const { context } = to
  const source = new AudioBufferSourceNode(context, { buffer: clip })
  const gain = new GainNode(context, { gain: loudness })
  const panner = new StereoPannerNode(context, { pan })

  source.connect(gain).connect(panner).connect(to)
  source.start(at)
}
