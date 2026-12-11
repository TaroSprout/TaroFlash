import { describe, test, expect } from 'vite-plus/test'
import {
  backFrom,
  dismissFrom,
  editCardOf,
  editFrom,
  positionAfter,
  stopEditFrom
} from '@/views/study-session/machine/session-position'
import { pouchFrom } from '@/views/study-session/machine/hand-position'
import { isBareStage, isStage } from '@/views/study-session/machine/study-stage'
import { isPouchOpen } from '@/views/study-session/machine/session-chrome'
import { screenNameOf } from '@/views/study-session/machine/session-screen'

const POUCH = { kind: 'pouch' }
const study = (stage, overlay = null) => ({ phase: 'study', stage, overlay })

const POSITIONS = {
  loading: study('loading'),
  resuming: study('resuming'),
  cover: study('cover'),
  hand: study('hand'),
  'hand + pouch': study('hand', POUCH),
  studying: study('studying'),
  'studying + edit': study('studying', { kind: 'edit', card_id: 5 }),
  'studying + pouch': study('studying', { kind: 'pouch', card_id: 5 }),
  payout: { phase: 'summary' }
}

const LEAVE = { leave: true }
const CLOSE_OVERLAY = { overlay: null }
const TO_COVER = { hand: false }

const NAMES = Object.keys(POSITIONS)

describe('backFrom', () => {
  const EXPECTED = {
    loading: LEAVE,
    resuming: LEAVE,
    cover: LEAVE,
    hand: TO_COVER,
    'hand + pouch': TO_COVER,
    studying: LEAVE,
    'studying + edit': LEAVE,
    'studying + pouch': LEAVE,
    payout: LEAVE
  }

  test('the table covers every position', () => {
    expect(Object.keys(EXPECTED)).toEqual(NAMES)
  })

  test.each(NAMES)('%s', (name) => {
    expect(backFrom(POSITIONS[name])).toEqual(EXPECTED[name])
  })
})

describe('dismissFrom', () => {
  const EXPECTED = {
    loading: LEAVE,
    resuming: LEAVE,
    cover: LEAVE,
    hand: TO_COVER,
    'hand + pouch': TO_COVER,
    studying: LEAVE,
    'studying + edit': LEAVE,
    'studying + pouch': CLOSE_OVERLAY,
    payout: LEAVE
  }

  test('the table covers every position', () => {
    expect(Object.keys(EXPECTED)).toEqual(NAMES)
  })

  test.each(NAMES)('%s', (name) => {
    expect(dismissFrom(POSITIONS[name])).toEqual(EXPECTED[name])
  })
})

describe('lookups', () => {
  const EXPECTED = {
    loading: 'round',
    resuming: 'resuming',
    cover: 'round',
    hand: 'hand',
    'hand + pouch': 'hand',
    studying: 'studying',
    'studying + edit': 'studying-edit',
    'studying + pouch': 'studying',
    payout: 'payout'
  }

  test('the table covers every position', () => {
    expect(Object.keys(EXPECTED)).toEqual(NAMES)
  })

  test.each(NAMES)('%s → screen name', (name) => {
    expect(screenNameOf(POSITIONS[name])).toBe(EXPECTED[name])
  })

  test.each(NAMES)('%s → editing card, bare studying, open pouch', (name) => {
    const position = POSITIONS[name]

    expect(editCardOf(position)).toBe(name === 'studying + edit' ? 5 : undefined)
    expect(isBareStage(position, 'studying')).toBe(name === 'studying')
    expect(isPouchOpen(position)).toBe(name === 'hand + pouch' || name === 'studying + pouch')
  })

  test('isStage matches the study stage whatever the overlay', () => {
    expect(isStage(POSITIONS['studying + edit'], 'studying')).toBe(true)
    expect(isBareStage(POSITIONS['studying + edit'], 'studying')).toBe(false)
  })
})

describe('transitions', () => {
  function table(stepFrom, expected) {
    return NAMES.map((name) => [name, stepFrom, expected[name] ?? null])
  }

  const CASES = [
    ...table((position) => editFrom(position, 9), {
      studying: { overlay: { kind: 'edit', card_id: 9 } }
    }).map((row) => ['editFrom', ...row]),
    ...table(stopEditFrom, {
      'studying + edit': CLOSE_OVERLAY
    }).map((row) => ['stopEditFrom', ...row]),
    ...table((position) => pouchFrom(position, 9), {
      hand: { pouch: true },
      'hand + pouch': { pouch: false },
      studying: { overlay: { kind: 'pouch', card_id: 9 } },
      'studying + pouch': CLOSE_OVERLAY
    }).map((row) => ['pouchFrom', ...row])
  ]

  test.each(CASES)('%s from %s', (_label, name, stepFrom, expected) => {
    expect(stepFrom(POSITIONS[name])).toEqual(expected)
  })

  test('editFrom does nothing with no active card', () => {
    expect(editFrom(POSITIONS.studying, undefined)).toBeNull()
  })

  test('pouchFrom opens no studying pouch with no active card', () => {
    expect(pouchFrom(POSITIONS.studying, undefined)).toBeNull()
  })
})

describe('positionAfter / the hand step', () => {
  const DEALT = { cover: study('hand') }
  const UNDEALT = { hand: study('cover'), 'hand + pouch': study('cover') }

  test.each(NAMES)('dealing from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { hand: true })).toEqual(DEALT[name] ?? position)
  })

  test.each(NAMES)('undealing from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { hand: false })).toEqual(UNDEALT[name] ?? position)
  })

  test('an overlay step leaves the hand as it is', () => {
    expect(positionAfter(study('hand'), { overlay: { kind: 'edit', card_id: 5 } })).toEqual(
      study('hand')
    )
  })
})

describe('positionAfter / the pouch step', () => {
  const OPENED = { hand: study('hand', POUCH), 'hand + pouch': study('hand', POUCH) }
  const CLOSED = { hand: study('hand'), 'hand + pouch': study('hand') }

  test.each(NAMES)('opening the pouch from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { pouch: true })).toEqual(OPENED[name] ?? position)
  })

  test.each(NAMES)('closing the pouch from %s', (name) => {
    const position = POSITIONS[name]

    expect(positionAfter(position, { pouch: false })).toEqual(CLOSED[name] ?? position)
  })
})
