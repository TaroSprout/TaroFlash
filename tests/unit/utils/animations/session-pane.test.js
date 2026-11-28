import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { sessionPaneEnter, sessionPaneLeave } from '@/utils/animations/session-pane'

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('sessionPaneEnter', () => {
  test('pops in from scale 0.9 + opacity 0 to settled scale 1 + opacity 1', () => {
    const el = document.createElement('div')
    const tween = sessionPaneEnter()(el)

    expect(gsap.getProperty(el, 'scale')).toBe(0.9)
    expect(gsap.getProperty(el, 'opacity')).toBe(0)
    expect(tween.vars).toMatchObject({ scale: 1, opacity: 1 })
  })

  test('delays the pop unless instant is set', () => {
    const tween = sessionPaneEnter()(document.createElement('div'))

    expect(tween.delay()).toBeGreaterThan(0)
  })

  test('delays the pop for real seconds whatever the tier time scale', () => {
    const plain = sessionPaneEnter()(document.createElement('div')).delay()
    gsap.globalTimeline.timeScale(2)

    const scaled = sessionPaneEnter()(document.createElement('div')).delay()
    gsap.globalTimeline.timeScale(1)

    expect(scaled).toBeCloseTo(plain * 2)
  })

  test('instant:true skips the delay', () => {
    const tween = sessionPaneEnter({ instant: true })(document.createElement('div'))

    expect(tween.delay()).toBe(0)
  })

  test('forwards onStart through to the tween vars', () => {
    const onStart = vi.fn()
    const tween = sessionPaneEnter({ onStart })(document.createElement('div'))

    expect(tween.vars.onStart).toBe(onStart)
  })

  test('hands the resting transform back to the stylesheet once it lands', () => {
    const el = document.createElement('div')

    sessionPaneEnter({ instant: true })(el).progress(1)

    expect(el.style.transform).toBe('')
  })
})

describe('sessionPaneLeave', () => {
  test('pins the leaving pane out of flow, height locked, before the tween runs', () => {
    const el = document.createElement('div')
    Object.defineProperty(el, 'getBoundingClientRect', { value: () => ({ height: 240 }) })

    const tween = sessionPaneLeave(el)

    expect(el.style.position).toBe('absolute')
    expect(el.style.height).toBe('240px')
    expect(tween.vars).toMatchObject({ opacity: 0 })
  })
})
