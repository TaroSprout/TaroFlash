import { describe, test, expect } from 'vite-plus/test'
import { createTimeline } from '@/game/music/timeline'

function* everySecond() {
  for (let count = 0; ; count++) yield { notes: [{ name: count, at: 0.25 }], lasts: 1 }
}

function timelineFrom(at) {
  const timeline = createTimeline()
  timeline.begin(everySecond(), at)

  return timeline
}

describe('the timeline', () => {
  test('gives each sound the time it plays at', () => {
    const timeline = timelineFrom(10)

    expect(timeline.due(10)).toEqual([
      { name: 0, at: 10.25 },
      { name: 1, at: 11.25 }
    ])
  })

  test('hands each sound out once', () => {
    const timeline = timelineFrom(0)
    const names = [0, 0, 0.2, 0.4, 1, 1.5, 2].flatMap((now) =>
      timeline.due(now).map(({ name }) => name)
    )

    expect(names).toEqual([0, 1, 2, 3])
  })

  test('carries on from now after a long gap, without the sounds it missed', () => {
    const timeline = timelineFrom(0)
    timeline.due(0)

    expect(timeline.due(500)).toEqual([
      { name: 2, at: 500.25 },
      { name: 3, at: 501.25 }
    ])
  })
})
