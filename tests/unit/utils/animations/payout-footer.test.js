import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const gsapMock = vi.hoisted(() => {
  const timelines = []

  function timeline() {
    const state = { added: [] }
    const tl = {
      state,
      add: (child) => {
        state.added.push(child)
        return tl
      }
    }
    timelines.push(tl)
    return tl
  }

  return { timelines, timeline }
})

vi.mock('gsap', () => ({ gsap: { timeline: gsapMock.timeline } }))

const { revealFooter, countScore, rise, count } = vi.hoisted(() => {
  const rise = { kind: 'rise' }
  const count = { kind: 'count' }

  return {
    rise,
    count,
    revealFooter: vi.fn(() => () => rise),
    countScore: vi.fn(() => count)
  }
})

vi.mock('@/utils/animations/payout-awards', () => ({ revealFooter }))
vi.mock('@/utils/animations/session-header-score', () => ({ countScore }))

import { revealAndCount } from '@/utils/animations/payout-footer'

beforeEach(() => {
  revealFooter.mockClear()
  countScore.mockClear()
})

describe('revealAndCount', () => {
  test('rises the footer, then counts the total up from 0', () => {
    const el = document.createElement('div')
    const onEnter = vi.fn()
    const onCount = vi.fn()

    const timeline = revealAndCount(el, 15, { onEnter, onCount })

    expect(revealFooter).toHaveBeenCalledWith(onEnter)
    expect(countScore).toHaveBeenCalledWith(0, 15, onCount)
    expect(timeline.state.added).toEqual([rise, count])
  })
})
