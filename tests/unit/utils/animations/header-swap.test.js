import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { headerSwap } from '@/utils/animations/header-swap'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function slot(count) {
  const parent = document.createElement('div')
  const children = Array.from({ length: count }, () => {
    const child = document.createElement('div')
    parent.append(child)
    return child
  })
  document.body.append(parent)

  return children
}

function swap({ fades = true, instant = false } = {}) {
  return headerSwap({ fades: () => fades, instant: () => instant })
}

describe('headerSwap', () => {
  test('fades the leaving control out when the move fades', () => {
    const [leaving] = slot(1)
    const done = vi.fn()

    swap().onLeave(leaving, done)

    expect(done).not.toHaveBeenCalled()
    expect(gsap.getTweensOf(leaving)[0].vars).toMatchObject({ opacity: 0 })
  })

  test('fades the entering control in beside the leaving one when the move fades', () => {
    const [, entering] = slot(2)
    const done = vi.fn()

    swap().onEnter(entering, done)

    const [tween] = gsap.getTweensOf(entering)
    expect(done).not.toHaveBeenCalled()
    expect(tween.vars.startAt).toMatchObject({ opacity: 0 })
    expect(tween.vars).toMatchObject({ opacity: 1 })
  })

  test('enters instantly with nothing leaving beside it', () => {
    const [entering] = slot(1)
    const done = vi.fn()

    swap().onEnter(entering, done)

    expect(done).toHaveBeenCalledOnce()
    expect(gsap.getTweensOf(entering)).toHaveLength(0)
  })

  test('swaps instantly when the move does not fade', () => {
    const [leaving, entering] = slot(2)
    const done = vi.fn()

    swap({ fades: false }).onLeave(leaving, done)
    swap({ fades: false }).onEnter(entering, done)

    expect(done).toHaveBeenCalledTimes(2)
    expect(gsap.getTweensOf(leaving)).toHaveLength(0)
    expect(gsap.getTweensOf(entering)).toHaveLength(0)
  })

  test('plays at zero duration under reduced motion', () => {
    const [leaving] = slot(1)

    swap({ instant: true }).onLeave(leaving, vi.fn())

    expect(leaving.style.opacity).toBe('0')
  })
})
