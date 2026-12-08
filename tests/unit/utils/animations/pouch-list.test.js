import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { tweenOf } from '@tests/helpers/deal-stage'
import { pouchListEnter, pouchListLeave } from '@/utils/animations/pouch-list'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function pouch(count = 3) {
  const el = document.createElement('div')
  const cards = Array.from({ length: count }, () => {
    const card = document.createElement('button')
    card.setAttribute('data-pouch-card', '')
    el.append(card)
    return card
  })
  document.body.append(el)

  return { el, cards }
}

describe('pouchListEnter', () => {
  test('drops the cards in from under the pouch, top card first', () => {
    const { el, cards } = pouch()

    pouchListEnter(el)

    const tween = tweenOf(cards[0])
    expect(tween.targets()).toEqual(cards)
    expect(tween.vars.startAt.y).toBeLessThan(0)
    expect(tween.vars).toMatchObject({ y: 0, opacity: 1, ease: 'spring' })
  })

  test('lands at once when instant', () => {
    const { el, cards } = pouch()

    pouchListEnter(el, { instant: true })

    expect(cards[2].style.opacity).toBe('')
    expect(cards[2].style.transform).toBe('')
  })

  test('does nothing with no cards', () => {
    const { el } = pouch(0)

    expect(pouchListEnter(el).duration()).toBe(0)
  })
})

describe('pouchListLeave', () => {
  test('lifts the cards back up, bottom card first', () => {
    const { el, cards } = pouch()

    pouchListLeave(el)

    const tween = tweenOf(cards[0])
    expect(tween.vars.y).toBeLessThan(0)
    expect(tween.vars).toMatchObject({ opacity: 0, ease: 'out', stagger: { from: 'end' } })
  })

  test('hides the cards at once when instant', () => {
    const { el, cards } = pouch()

    pouchListLeave(el, { instant: true })

    expect(cards[0].style.opacity).toBe('0')
  })
})
