import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { headerSwap } from '@/utils/animations/header-swap'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function slot(...pages) {
  const parent = document.createElement('div')
  const children = pages.map((page) => {
    const child = document.createElement('div')
    child.setAttribute('data-header-page', page)
    parent.append(child)
    return child
  })
  document.body.append(parent)

  return children
}

function swapTo(page, { instant = false } = {}) {
  return headerSwap({ pages: ['round', 'hand'], page: () => page, instant: () => instant })
}

describe('headerSwap', () => {
  test('fades the leaving round control out when the hand page comes in', () => {
    const [leaving] = slot('round')
    const done = vi.fn()

    swapTo('hand').onLeave(leaving, done)

    expect(done).not.toHaveBeenCalled()
    expect(gsap.getTweensOf(leaving)[0].vars).toMatchObject({ opacity: 0 })
  })

  test('fades the entering hand control in beside the leaving round one', () => {
    const [, entering] = slot('round', 'hand')
    const done = vi.fn()

    swapTo('hand').onEnter(entering, done)

    const [tween] = gsap.getTweensOf(entering)
    expect(done).not.toHaveBeenCalled()
    expect(tween.vars.startAt).toMatchObject({ opacity: 0 })
    expect(tween.vars).toMatchObject({ opacity: 1 })
  })

  test('swaps instantly between any other pages', () => {
    const [leaving, entering] = slot('round', 'settings')
    const done = vi.fn()

    swapTo('settings').onLeave(leaving, done)
    swapTo('settings').onEnter(entering, done)

    expect(done).toHaveBeenCalledTimes(2)
    expect(gsap.getTweensOf(leaving)).toHaveLength(0)
    expect(gsap.getTweensOf(entering)).toHaveLength(0)
  })

  test('swaps instantly within one page, such as a title change', () => {
    const [, entering] = slot('hand', 'hand')
    const done = vi.fn()

    swapTo('hand').onEnter(entering, done)

    expect(done).toHaveBeenCalledOnce()
  })

  test('plays at zero duration under reduced motion', () => {
    const [leaving] = slot('hand')

    swapTo('round', { instant: true }).onLeave(leaving, vi.fn())

    expect(leaving.style.opacity).toBe('0')
  })
})
