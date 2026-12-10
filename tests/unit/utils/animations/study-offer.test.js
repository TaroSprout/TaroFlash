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

const FALL_SPAN = STUDY_CARD_RISE_DURATION + 0.1
const RISE_DELAY = FLIP_DURATION + STUDY_CARD_DROP_DURATION
const BEAT = 0.001

describe('stageCardStow', () => {
  test('sounds the flip at once, then drops the card out with a deal once its flip has played', () => {
    const card = stageCard()
    const flip = vi.fn()
    const deal = vi.fn()
    const stow = stageCardStow(card, { instant: false, flip_cue: flip, drop_cue: deal })

    stow.time(FLIP_DURATION - BEAT)
    const flipping = [flip.mock.calls.length, deal.mock.calls.length, card.style.opacity]
    stow.progress(1)

    expect(flipping).toEqual([1, 0, ''])
    expect(stow.duration()).toBeCloseTo(FLIP_DURATION + STUDY_CARD_DROP_DURATION)
    expect([flip.mock.calls.length, deal.mock.calls.length, card.style.opacity]).toEqual([
      1,
      1,
      '0'
    ])
  })

  test('drops the card at once under reduced motion, still sounding the flip and the deal once', () => {
    const flip = vi.fn()
    const deal = vi.fn()
    const stow = stageCardStow(stageCard(), { instant: true, flip_cue: flip, drop_cue: deal })

    expect(stow.duration()).toBe(0)
    expect([flip.mock.calls.length, deal.mock.calls.length]).toEqual([1, 1])
  })
})

describe('stageCardReturn', () => {
  test('raises the card with a deal once every offered card has fallen', () => {
    const card = stageCard()
    const deal = vi.fn()
    const rise = stageCardReturn(card, { instant: false, rise_cue: deal })

    rise.time(FALL_SPAN - BEAT)
    const waiting = [deal.mock.calls.length, card.style.opacity]
    rise.progress(1)

    expect(waiting).toEqual([0, '0'])
    expect(rise.duration()).toBeCloseTo(FALL_SPAN + STUDY_CARD_DROP_DURATION)
    expect(deal).toHaveBeenCalledOnce()
    expect([card.style.opacity, card.style.transform]).toEqual(['', ''])
  })

  test('raises the card at once under reduced motion, still sounding the deal once', () => {
    const deal = vi.fn()
    const rise = stageCardReturn(stageCard(), { instant: true, rise_cue: deal })

    expect(rise.duration()).toBe(0)
    expect(deal).toHaveBeenCalledOnce()
  })
})

describe('studyOfferEnter', () => {
  test('raises every offered card once the study card has flipped and dropped, ticking as each one rises', () => {
    const { el, cards } = offerRow()
    const tick = vi.fn()
    const rise = studyOfferEnter(el, { instant: false, tick })

    rise.time(RISE_DELAY - BEAT)
    const before = [tick.mock.calls.length, cards[0].style.opacity]
    rise.time(RISE_DELAY + 0.05 + BEAT)
    const two = tick.mock.calls.length
    rise.progress(1)

    expect(before).toEqual([0, '0'])
    expect(two).toBe(2)
    expect(tick).toHaveBeenCalledTimes(3)
  })

  test('ticks once under reduced motion', () => {
    const { el } = offerRow()
    const tick = vi.fn()

    studyOfferEnter(el, { instant: true, tick })

    expect(tick).toHaveBeenCalledOnce()
  })
})

describe('studyOfferLeave', () => {
  test('plays the rise backwards, last card first, ending every card hidden', () => {
    const { el, cards } = offerRow(3)
    const tween = studyOfferLeave(el, { instant: false, tick: vi.fn() })

    tween.progress(0.1)
    const early = cards.map((card) => Number(card.style.opacity || 1))
    tween.progress(1)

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

describe('studyOfferLeave ticks', () => {
  test('ticks once per card as each one finishes falling, last card first', () => {
    const { el } = offerRow(3)
    const tick = vi.fn()
    const fall = studyOfferLeave(el, { instant: false, tick })
    const span = fall.duration()
    const checks = [span - 0.1 - BEAT, span - 0.1 + BEAT, span - 0.05 + BEAT, span - BEAT]
    const counts = checks.map((at) => {
      fall.time(at)
      return tick.mock.calls.length
    })
    fall.progress(1)

    expect(span).toBeCloseTo(FALL_SPAN)
    expect(counts).toEqual([0, 1, 2, 2])
    expect(tick).toHaveBeenCalledTimes(3)
  })

  test('ticks once under reduced motion', () => {
    const { el } = offerRow(3)
    const tick = vi.fn()

    studyOfferLeave(el, { instant: true, tick })

    expect(tick).toHaveBeenCalledOnce()
  })
})

describe('studyOfferLeave with Choose showing', () => {
  test('lifts the Choose button back out as the cards start to fall', () => {
    const { el, cards } = offerRow(3)
    const [anchor] = marked(el, 'data-offer-choose', 1)
    const tween = studyOfferLeave(el, { instant: false, tick: vi.fn() })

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
