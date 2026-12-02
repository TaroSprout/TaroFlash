import { describe, test, expect, vi } from 'vite-plus/test'
import {
  CARD_FLING_DURATION,
  CARD_SNAP_BACK_DURATION,
  flingCardAway,
  snapCardBack
} from '@/utils/animations/card-fling'

function el() {
  return document.createElement('div')
}

describe('flingCardAway', () => {
  test('flies the card the given distance in its direction, tilted the same way', () => {
    const card = el()

    flingCardAway(card, -1, 900, vi.fn())

    expect(card.style.transition).toBe(`transform ${CARD_FLING_DURATION}s ease-out`)
    expect(card.style.transform).toBe('translateX(-900px) rotate(-45deg)')
  })

  test('lands once its transition ends', () => {
    const card = el()
    const onLanded = vi.fn()

    flingCardAway(card, 1, 900, onLanded)
    expect(onLanded).not.toHaveBeenCalled()

    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })

  test('lands once, however its transition finishes', () => {
    const card = el()
    const onLanded = vi.fn()

    flingCardAway(card, 1, 900, onLanded)
    card.dispatchEvent(new Event('transitioncancel'))
    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })

  test('a cancelled snap-back does not land the fling that replaced it', () => {
    const card = el()
    const onLanded = vi.fn()
    card.getAnimations = () => [{ playState: 'running' }]

    flingCardAway(card, 1, 900, onLanded)
    card.dispatchEvent(new Event('transitioncancel'))

    expect(onLanded).not.toHaveBeenCalled()

    card.getAnimations = () => []
    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })
})

describe('flingCardAway — a transition inside the card', () => {
  test.each(['transitionend', 'transitioncancel'])('a child %s does not land the card', (type) => {
    const card = el()
    const label = el()
    card.append(label)
    const onLanded = vi.fn()

    flingCardAway(card, 1, 900, onLanded)
    label.dispatchEvent(new Event(type, { bubbles: true }))

    expect(onLanded).not.toHaveBeenCalled()

    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })
})

describe('snapCardBack', () => {
  test('returns the card to rest over the snap-back length', () => {
    const card = el()
    card.style.transform = 'translateX(40px)'

    snapCardBack(card, vi.fn())

    expect(card.style.transition).toBe(`transform ${CARD_SNAP_BACK_DURATION}s ease-out`)
    expect(card.style.transform).toBe('')
  })

  test('reports rest once, when its transition ends', () => {
    const card = el()
    const onRested = vi.fn()

    snapCardBack(card, onRested)
    card.dispatchEvent(new Event('transitionend'))
    card.dispatchEvent(new Event('transitionend'))

    expect(onRested).toHaveBeenCalledOnce()
  })
})
