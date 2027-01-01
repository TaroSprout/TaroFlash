import { SPARK_CLIPS, type Spark } from '../crackle'
import { clipOf, playClip } from './clip'
import { raiseToPeak, SAMPLE_RATE } from './samples'

const SECONDS = 0.06
const PEAK = 0.6
const BRIGHTNESS = { first: 0.25, rises: 0.12 }
const RINGS = { first: 0.0012, rises: 0.0011 }

let clips: AudioBuffer[] | undefined

export function playSpark(spark: Spark, to: AudioNode) {
  clips ??= makeClips()
  playClip(clips[spark.clip], spark, to)
}

function makeClips(): AudioBuffer[] {
  return Array.from({ length: SPARK_CLIPS }, (_, clip) => {
    const samples = sparkSamples(clip)

    return clipOf(samples)
  })
}

export function sparkSamples(clip: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(SECONDS * SAMPLE_RATE)
  const brightness = BRIGHTNESS.first + BRIGHTNESS.rises * clip
  const rings = RINGS.first + RINGS.rises * clip
  let soft = 0

  for (let i = 0; i < samples.length; i++) {
    soft += brightness * (Math.random() * 2 - 1 - soft)
    samples[i] = soft * Math.exp(-i / SAMPLE_RATE / rings)
  }
  raiseToPeak(samples, PEAK)

  return samples
}
