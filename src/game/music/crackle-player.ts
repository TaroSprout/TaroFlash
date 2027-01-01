import { playCrackle, type Spark } from './crackle'
import type { Playing } from './follow-audio'
import { playSpark } from './instruments/spark'
import { gainAt } from './level'
import { CRACKLE_LEVEL } from './scenes'
import { createTimeline, TICK_MS } from './timeline'

const TRIM = 0.9

export function playCandle(context: AudioContext): Playing {
  const gain = gainAt(CRACKLE_LEVEL, TRIM)
  const output = new GainNode(context, { gain })
  const timeline = createTimeline<Spark>()
  const sparks = playCrackle(Math.random)

  output.connect(context.destination)
  timeline.begin(sparks, context.currentTime)
  const ticking = setInterval(playDue, TICK_MS)

  function playDue() {
    for (const spark of timeline.due(context.currentTime)) playSpark(spark, output)
  }

  function stop() {
    clearInterval(ticking)
    output.disconnect()
  }

  return { context, stop }
}
