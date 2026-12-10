import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { marked } from '@tests/helpers/deal-stage'
import { FLIP_DURATION } from '@/utils/animations/flip'
import { STUDY_CARD_DROP_DURATION } from '@/utils/animations/study-deal'
import {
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
  const cards = marked(el, 'data-offer-card', count)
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
  test('raises the card once the offered cards have dropped away', () => {
    const tween = stageCardReturn(stageCard(), { instant: false })

    expect(tween.delay()).toBe(STUDY_CARD_DROP_DURATION)
    expect(tween.vars).toMatchObject({ opacity: 1, clearProps: 'transform,opacity' })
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
  test('drops every offered card away at once', () => {
    const { el, cards } = offerRow(2)
    const tween = studyOfferLeave(el, { instant: false })

    expect(tween.targets()).toEqual(cards)
    expect(tween.delay()).toBe(0)
    expect(tween.vars).toMatchObject({ opacity: 0 })
  })
})

describe('offerChooseEnter', () => {
  test('drops the Choose button down into place', () => {
    const tween = offerChooseEnter(stageCard(), { instant: false })

    expect(tween.vars).toMatchObject({ y: 0, opacity: 1 })
  })

  test('shows the Choose button at once under reduced motion', () => {
    const tween = offerChooseEnter(stageCard(), { instant: true })

    expect(tween.duration()).toBe(0)
  })
})

describe('offerChooseLeave', () => {
  test('fades the Choose button out', () => {
    const tween = offerChooseLeave(stageCard(), { instant: false })

    expect(tween.vars).toMatchObject({ opacity: 0 })
  })
})
