export const SAMPLE_RATE = 44100

export function raiseToPeak(samples: Float32Array, peak: number) {
  let highest = 0

  for (const sample of samples) highest = Math.max(highest, sample, -sample)
  for (let i = 0; i < samples.length; i++) samples[i] *= peak / highest
}
