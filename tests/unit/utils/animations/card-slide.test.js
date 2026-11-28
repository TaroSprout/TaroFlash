import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { cardSlideEnter, cardSlideLeave } from '@/utils/animations/card-slide'

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('cardSlideEnter', () => {
  test('forward direction primes from xPercent 100 and settles at 0', () => {
    const el = document.createElement('div')
    const tween = cardSlideEnter('forward')(el)

    expect(tween.vars.startAt).toMatchObject({ xPercent: 100 })
    expect(tween.vars).toMatchObject({ xPercent: 0 })
  })

  test('back direction primes from xPercent -100 and settles at 0', () => {
    const tween = cardSlideEnter('back')(document.createElement('div'))

    expect(tween.vars.startAt).toMatchObject({ xPercent: -100 })
  })

  test('hands the resting transform back to the stylesheet once it lands', () => {
    const el = document.createElement('div')

    cardSlideEnter('forward')(el).progress(1)

    expect(el.style.transform).toBe('')
  })
})

describe('cardSlideLeave', () => {
  test('pins the leaving node out of flow before the tween runs', () => {
    const el = document.createElement('div')
    const tween = cardSlideLeave('forward')(el)

    expect(el.style.position).toBe('absolute')
    expect(tween.vars).toMatchObject({ xPercent: -100 })
  })

  test('back direction tweens to xPercent 100', () => {
    const tween = cardSlideLeave('back')(document.createElement('div'))

    expect(tween.vars).toMatchObject({ xPercent: 100 })
  })

  test('both panes share one duration and easing', () => {
    const enter = cardSlideEnter('forward')(document.createElement('div'))
    const leave = cardSlideLeave('forward')(document.createElement('div'))

    expect(enter.duration()).toBe(leave.duration())
    expect(enter.vars.ease).toBe(leave.vars.ease)
  })
})
