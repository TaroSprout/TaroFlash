import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { beforeRoundHit, hitRoundCard, stampRoundCheck } from '@/utils/animations/round-path'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function badge() {
  const el = document.createElement('div')
  document.body.append(el)

  return el
}

describe('stampRoundCheck', () => {
  test('drops the check in from large and clear, settling to its rest', () => {
    const el = badge()

    const stamp = stampRoundCheck(el)

    stamp.seek(0.01)
    expect(gsap.getProperty(el, 'scale')).toBeGreaterThan(1)
    expect(gsap.getProperty(el, 'opacity')).toBe(0)
    stamp.progress(1)
    expect(el.style.transform).toBe('')
    expect(el.style.opacity).toBe('')
  })

  test('holds after the card lands, stamps, then holds before handing on', () => {
    const el = badge()

    const stamp = stampRoundCheck(el)

    expect(stamp.duration()).toBeCloseTo(0.5 + 0.3 + 0.6)
    stamp.seek(0.45)
    expect(gsap.getProperty(el, 'opacity')).toBe(0)
  })

  test('presses the lifted card down on impact and springs it back', () => {
    const press = document.createElement('div')
    document.body.append(press)

    const stamp = stampRoundCheck(badge(), { press })

    expect(stamp.duration()).toBeCloseTo(0.5 + 0.3 + 0.08 + 0.45 + 0.6)
    stamp.seek(0.5 + 0.3 + 0.08)
    expect(gsap.getProperty(press, 'y')).toBeGreaterThan(0)
    stamp.progress(1)
    expect(press.style.transform).toBe('')
  })

  test('calls the impact cue as the check lands, not before', () => {
    let impacts = 0

    const stamp = stampRoundCheck(badge(), { onImpact: () => (impacts += 1) })

    stamp.seek(0.5 + 0.2, false)
    expect(impacts).toBe(0)
    stamp.seek(0.5 + 0.3 + 0.01, false)
    expect(impacts).toBe(1)
  })

  test('plays instantly when asked', () => {
    const stamp = stampRoundCheck(badge(), { instant: true })

    expect(stamp.duration()).toBe(0)
  })
})

describe('beforeRoundHit', () => {
  test('runs the hit once the card has landed and paused', () => {
    let ran = false

    const hold = beforeRoundHit(() => (ran = true))

    expect(hold.delay()).toBeCloseTo(0.9)
    hold.progress(1)
    expect(ran).toBe(true)
  })
})

describe('hitRoundCard', () => {
  test('knocks the card back and twists it about its centre without scaling it', () => {
    const el = badge()

    hitRoundCard(el).seek(0.07)

    expect(gsap.getProperty(el, 'x')).toBeLessThan(0)
    expect(gsap.getProperty(el, 'rotation')).toBeLessThan(0)
    expect(gsap.getProperty(el, 'scale')).toBe(1)
    expect(el.style.transformOrigin).toBe('50% 50%')
  })

  test('wobbles back to rest and hands the transform back', () => {
    const el = badge()

    hitRoundCard(el).progress(1)

    expect(el.style.transform).toBe('')
  })
})
