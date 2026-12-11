import { describe, test, expect } from 'vite-plus/test'
import { labelBlockers } from '@/views/study-session/session-score/label-blockers'

function box(rank, left, right) {
  return { rank, left, right }
}

describe('labelBlockers', () => {
  test('shows every label when none overlap', () => {
    expect(labelBlockers([box(1, 0, 10), box(2, 20, 30), box(0, 40, 50)])).toEqual([
      null,
      null,
      null
    ])
  })

  test('hides a label behind the higher-ranked one it overlaps', () => {
    expect(labelBlockers([box(1, 0, 10), box(0, 5, 15)])).toEqual([1, null])
  })

  test('ranks the score over the target over the rung', () => {
    const target = box(1, 0, 10)
    const rung = box(2, 4, 14)
    const score = box(0, 8, 18)

    expect(labelBlockers([target, rung, score])).toEqual([2, 2, null])
  })

  test('lets a label show when it only overlaps a hidden one', () => {
    const target = box(1, 10, 20)
    const rung = box(2, 0, 12)
    const score = box(0, 18, 28)

    expect(labelBlockers([target, rung, score])).toEqual([2, null, null])
  })

  test('treats labels that only touch as clear', () => {
    expect(labelBlockers([box(1, 0, 10), box(0, 10, 20)])).toEqual([null, null])
  })

  test('never hides labels with no width', () => {
    expect(labelBlockers([box(1, 0, 0), box(0, 0, 0)])).toEqual([null, null])
  })
})
