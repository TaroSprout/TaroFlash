import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { hand, marked, ticker, tweenOf } from '@tests/helpers/deal-stage'
import { RETURN_OVERLAP } from '@/utils/animations/hand-deal'
import { studyDealBeforeEnter, studyDealSwap } from '@/utils/animations/study-deal'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function studying(slot_count = 3) {
  const el = document.createElement('div')
  const slots = marked(el, 'data-study-slot', slot_count)
  const [card] = marked(el, 'data-deal-card', 1)
  document.body.append(el)

  return { el, slots, card }
}

describe('studyDealBeforeEnter', () => {
  test('hides the loadout slots and the card before the deal starts', () => {
    const pane = studying()

    studyDealBeforeEnter(pane.el)

    expect(pane.slots.map((slot) => slot.style.opacity)).toEqual(['0', '0', '0'])
    expect(pane.card.style.opacity).toBe('0')
  })
})

describe('studyDealSwap', () => {
  test('drops the hand out of flow and deals its tiles away', () => {
    const { el, tiles } = hand()

    studyDealSwap(() => false).onLeave(el, vi.fn())

    expect(el.style.position).toBe('absolute')
    expect(tweenOf(tiles[0]).vars).toMatchObject({ opacity: 0 })
  })

  test('ticks the tiles away through the leave cues', () => {
    const { el } = hand(3)
    const { tick, ticks } = ticker()

    studyDealSwap(() => false, { tick }).onLeave(el, vi.fn())
    tweenOf(el.querySelector('[data-deal-tile]')).parent.progress(1)

    expect(ticks()).toBe(3)
  })

  test('deals the studying pane in only once the hand is nearly gone', () => {
    const leaving = hand()
    const pane = studying()
    const swap = studyDealSwap(() => false)

    swap.onLeave(leaving.el, vi.fn())
    const leave = tweenOf(leaving.tiles[0]).parent
    swap.onEnter(pane.el, vi.fn())
    const enter = tweenOf(pane.slots[0]).parent

    expect(enter.delay()).toBeCloseTo(leave.duration() - RETURN_OVERLAP)
  })

  test('raises the loadout slots before the card slides up', () => {
    const pane = studying()

    studyDealSwap(() => false).onEnter(pane.el, vi.fn())
    const slots = tweenOf(pane.slots[0])
    const card = tweenOf(pane.card)

    expect(slots.vars).toMatchObject({ y: 0, opacity: 1 })
    expect(card.vars).toMatchObject({ y: 0, opacity: 1 })
    expect(card.startTime()).toBeGreaterThan(slots.startTime())
  })

  test('lands at once under reduced motion', () => {
    const leaving = hand()
    const pane = studying()
    const swap = studyDealSwap(() => true)

    swap.onLeave(leaving.el, vi.fn())
    swap.onEnter(pane.el, vi.fn())

    expect(leaving.tiles[0].style.opacity).toBe('0')
    expect(pane.card.style.opacity).toBe('')
    expect(pane.slots[0].style.opacity).toBe('')
  })

  test('calls done once the card has risen', async () => {
    const pane = studying()
    const done = vi.fn()

    studyDealSwap(() => false).onEnter(pane.el, done)
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    tweenOf(pane.card).parent.progress(1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
  })
})
