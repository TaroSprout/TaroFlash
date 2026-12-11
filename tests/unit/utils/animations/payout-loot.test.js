import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const gsapMock = vi.hoisted(() => {
  const timelines = []
  const set = vi.fn()

  function timeline() {
    const state = { to: [], added: [], sets: [] }
    const tl = {
      state,
      to: (target, vars) => {
        state.to.push({ target, vars })
        return tl
      },
      add: (child, position) => {
        state.added.push({ child, position })
        return tl
      },
      set: (target, vars) => {
        state.sets.push({ target, vars })
        return tl
      }
    }
    timelines.push(tl)
    return tl
  }

  return { timelines, set, timeline }
})

vi.mock('gsap', () => ({ gsap: { timeline: gsapMock.timeline, set: gsapMock.set } }))

const { dealAward } = vi.hoisted(() => ({
  dealAward: vi.fn((index) => (el) => ({ dealt: index, el }))
}))

vi.mock('@/utils/animations/payout-awards', () => ({ dealAward }))

import { dealLoot, hideLoot, restLoot } from '@/utils/animations/payout-loot'

function el() {
  return document.createElement('div')
}

beforeEach(() => {
  gsapMock.timelines.length = 0
  gsapMock.set.mockClear()
  dealAward.mockClear()
})

describe('hideLoot', () => {
  test('hides the heading and every card', () => {
    const heading = el()
    const cards = [el()]

    hideLoot(heading, cards)

    expect(gsapMock.set).toHaveBeenCalledWith([heading, ...cards], { opacity: 0 })
  })
})

describe('restLoot', () => {
  test('hands the heading and cards back to their rest', () => {
    const heading = el()
    const cards = [el()]

    restLoot(heading, cards)

    expect(gsapMock.set).toHaveBeenCalledWith([heading, ...cards], {
      clearProps: 'transform,opacity'
    })
  })
})

describe('dealLoot', () => {
  test('fades the heading in first', () => {
    const heading = el()

    const timeline = dealLoot(heading, [], vi.fn())

    expect(timeline.state.to[0]).toEqual({
      target: heading,
      vars: { opacity: 1, duration: 0.3, ease: 'out' }
    })
  })

  test('deals each card with the award deal motion once the heading has faded in', () => {
    const cards = [el(), el()]

    const timeline = dealLoot(el(), cards, vi.fn())

    expect(dealAward.mock.calls.map(([index, stack]) => [index, stack])).toEqual([
      [0, { count: 1, peek: 0, stage: 48 }],
      [1, { count: 2, peek: 0, stage: 48 }]
    ])
    expect(timeline.state.added).toEqual([
      { child: { dealt: 0, el: cards[0] }, position: 0.3 },
      { child: { dealt: 1, el: cards[1] }, position: 0.3 }
    ])
  })

  test('reports each card as it arrives', () => {
    const onArrive = vi.fn()

    dealLoot(el(), [el(), el()], onArrive)
    dealAward.mock.calls.forEach(([, , onAppear]) => onAppear())

    expect(onArrive.mock.calls).toEqual([[0], [1]])
  })

  test('hands everything back to its rest once dealt', () => {
    const heading = el()
    const cards = [el()]

    const timeline = dealLoot(heading, cards, vi.fn())

    expect(timeline.state.sets.at(-1)).toEqual({
      target: [heading, ...cards],
      vars: { clearProps: 'transform,opacity' }
    })
  })
})
