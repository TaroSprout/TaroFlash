import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { State } from 'ts-fsrs'
import { useCloseCalls } from '@/views/study-session/composables/use-close-calls'

function card(id, state = State.Review) {
  return { id, review: { state } }
}

describe('useCloseCalls', () => {
  let retrievability
  let close_calls

  beforeEach(() => {
    retrievability = new Map()
    close_calls = useCloseCalls((entry) => retrievability.get(entry.id))
  })

  test('a review card below 0.7 retrievability records the next ordinal', () => {
    retrievability.set(1, 0.69)

    expect(close_calls.record(card(1))).toBe(1)
    expect(close_calls.earned.value).toBe(1)
  })

  test.each([0.7, 0.95, undefined])('a retrievability of %s records nothing', (value) => {
    retrievability.set(1, value)

    expect(close_calls.record(card(1))).toBeUndefined()
    expect(close_calls.earned.value).toBe(0)
  })

  test.each([State.New, State.Learning, State.Relearning])(
    'a card in state %s records nothing',
    (state) => {
      retrievability.set(1, 0.1)

      expect(close_calls.record(card(1, state))).toBeUndefined()
    }
  )

  test('a card with no review records nothing', () => {
    retrievability.set(1, 0.1)

    expect(close_calls.record({ id: 1 })).toBeUndefined()
  })

  test('caps at two per session', () => {
    for (const id of [1, 2, 3]) retrievability.set(id, 0.5)

    const ordinals = [1, 2, 3].map((id) => close_calls.record(card(id)))

    expect(ordinals).toEqual([1, 2, undefined])
  })

  test('the same card records only once', () => {
    retrievability.set(1, 0.5)

    close_calls.record(card(1))

    expect(close_calls.record(card(1))).toBeUndefined()
  })

  test('restore keeps the first two unique saved cards', () => {
    close_calls.restore([4, 4, 9, 12])

    expect(close_calls.snapshot()).toEqual([4, 9])
    expect(close_calls.earned.value).toBe(2)
  })

  test('a restored card cannot record again', () => {
    retrievability.set(4, 0.5)
    close_calls.restore([4])

    expect(close_calls.record(card(4))).toBeUndefined()
  })
})
