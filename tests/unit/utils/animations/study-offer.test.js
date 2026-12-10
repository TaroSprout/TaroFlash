import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { marked } from '@tests/helpers/deal-stage'
import { FLIP_DURATION } from '@/utils/animations/flip'
import { STUDY_CARD_DROP_DURATION, STUDY_CARD_RISE_DURATION } from '@/utils/animations/study-deal'
import {
  offerCardsRestack,
  offerChooseEnter,
  offerChooseLeave,
  stageCardReturn,
  stageCardStow,
  studyOfferEnter,
  studyOfferLeave
} from '@/utils/animations/study-offer'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function offerRow(count = 3) {
  const el = document.createElement('div')
  const cards = marked(el, 'data-offer-rise', count)
  document.body.append(el)

  return { el, cards }
}

function stageCard() {
  const el = document.createElement('div')
  document.body.append(el)

  return el
}

describe('stageCardStow', () => {
  test('drops the card out only once its flip to the cover has played', () => {
    const tween = stageCardStow(stageCard(), { instant: false })

    expect(tween.delay()).toBe(FLIP_DURATION)
    expect(tween.vars).toMatchObject({ opacity: 0 })
  })

  test('drops the card at once under reduced motion', () => {
    const tween = stageCardStow(stageCard(), { instant: true })

    expect(tween.delay()).toBe(0)
    expect(tween.duration()).toBe(0)
  })
})

describe('stageCardReturn', () => {
  test('plays the stow drop backwards once every offered card has fallen', () => {
    const card = stageCard()
    const tween = stageCardReturn(card, { instant: false })

    tween.progress(0)
    const hidden = card.style.opacity
    tween.progress(1)

    expect(tween.delay()).toBeCloseTo(STUDY_CARD_RISE_DURATION + 0.1)
    expect(tween.duration()).toBeCloseTo(STUDY_CARD_DROP_DURATION)
    expect(hidden).toBe('0')
    expect(card.style.opacity).toBe('')
    expect(card.style.transform).toBe('')
  })

  test('raises the card at once under reduced motion', () => {
    const tween = stageCardReturn(stageCard(), { instant: true })

    expect(tween.delay()).toBe(0)
    expect(tween.duration()).toBe(0)
  })
})

describe('studyOfferEnter', () => {
  test('raises every offered card once the study card has flipped and dropped', () => {
    const { el, cards } = offerRow()
    const tween = studyOfferEnter(el, { instant: false })

    expect(tween.targets()).toEqual(cards)
    expect(tween.delay()).toBeCloseTo(FLIP_DURATION + STUDY_CARD_DROP_DURATION)
  })
})

describe('studyOfferLeave', () => {
  test('plays the rise backwards, last card first, ending every card hidden', () => {
    const { el, cards } = offerRow(3)
    const tween = studyOfferLeave(el, { instant: false })

    tween.progress(0.1)
    const early = cards.map((card) => Number(card.style.opacity || 1))
    tween.progress(1)

    expect(tween.delay()).toBe(0)
    expect(tween.duration()).toBeCloseTo(STUDY_CARD_RISE_DURATION + 0.1)
    expect(early[2]).toBeLessThan(early[0])
    expect(cards.map((card) => card.style.opacity)).toEqual(['0', '0', '0'])
  })
})

function chooseSlot() {
  const el = stageCard()
  const [anchor] = marked(el, 'data-offer-choose', 1)

  return { el, anchor }
}

describe('studyOfferLeave with Choose showing', () => {
  test('lifts the Choose button back out as the cards start to fall', () => {
    const { el, cards } = offerRow(3)
    const [anchor] = marked(el, 'data-offer-choose', 1)
    const tween = studyOfferLeave(el, { instant: false })

    tween.progress(0.3)
    const lifting = Number(anchor.style.opacity)
    tween.progress(1)

    expect(lifting).toBeLessThan(1)
    expect(anchor.style.opacity).toBe('0')
    expect(cards.map((card) => card.style.opacity)).toEqual(['0', '0', '0'])
  })
})

describe('offerChooseEnter', () => {
  test('drops the Choose anchor down into place', () => {
    const { el, anchor } = chooseSlot()
    const tween = offerChooseEnter(el, { instant: false })

    expect(tween.targets()).toEqual([anchor])
    expect(tween.vars).toMatchObject({ y: 0, opacity: 1 })
  })

  test('shows the Choose button at once under reduced motion', () => {
    const tween = offerChooseEnter(chooseSlot().el, { instant: true })

    expect(tween.duration()).toBe(0)
  })
})

describe('offerChooseLeave', () => {
  test('fades the Choose anchor out', () => {
    const { el, anchor } = chooseSlot()
    const tween = offerChooseLeave(el, { instant: false })

    expect(tween.targets()).toEqual([anchor])
    expect(tween.vars).toMatchObject({ opacity: 0 })
  })
})

describe('offerCardsRestack', () => {
  test('dips the cards 16px and tucks them apart, restacks them at the bottom, then settles them back to rest', () => {
    const { cards } = offerRow(2)
    const at_bottom = []
    const onDone = vi.fn()
    const timeline = offerCardsRestack(cards, {
      apart: [-40, 40],
      onBottom: () =>
        at_bottom.push(
          cards.map((card) => [gsap.getProperty(card, 'x'), gsap.getProperty(card, 'y')])
        ),
      onDone
    })

    timeline.progress(1)

    expect(timeline.duration()).toBeCloseTo(0.2)
    expect(at_bottom).toEqual([
      [
        [-40, 16],
        [40, 16]
      ]
    ])
    expect(onDone).toHaveBeenCalledOnce()
    expect(cards.map((card) => card.style.transform)).toEqual(['', ''])
  })
})
