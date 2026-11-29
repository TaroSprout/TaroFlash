import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref, shallowRef } from 'vue'
import { FSRS, Rating, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { useActiveCardStudy } from '@/views/study-session/composables/active-card-study'
import { start } from '@/views/study-session/session-record'

const { mockEmitSfx, mockFlip, mockResetSides, mockScheduleGrade, captured } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockFlip: vi.fn(),
  mockResetSides: vi.fn(),
  mockScheduleGrade: vi.fn(() => ({ result: {}, review: {}, log: {} })),
  captured: { sides: null, preview: null }
}))

const { current_card_side } = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { current_card_side: ref('front') }
})

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('@/views/study-session/composables/card-sides', () => ({
  useCardSides: (deps) => {
    captured.sides = deps
    return {
      current_card_side,
      is_starting_side: { value: true },
      startingSideForCard: (card) => (card?.deck_id === 2 ? 'back' : 'front'),
      flip: mockFlip,
      reset: mockResetSides
    }
  }
}))

vi.mock('@/views/study-session/composables/rating-times', () => ({
  useRatingTimes: (preview) => {
    captured.preview = preview
    return { value: { bare: {}, label: {} } }
  }
}))

vi.mock('@/views/study-session/session-grading', async (importOriginal) => ({
  ...(await importOriginal()),
  scheduleGrade: mockScheduleGrade
}))

const SCHEDULERS = {
  1: new FSRS(generatorParameters({ request_retention: 0.7, enable_fuzz: false })),
  2: new FSRS(
    generatorParameters({ request_retention: 0.97, learning_steps: ['1d'], enable_fuzz: false })
  )
}

function makeStudy({ active = { id: 1, deck_id: 1 }, next, content = new Map() } = {}) {
  const store = {
    record: shallowRef(null),
    state: ref('studying'),
    is_ending: ref(false),
    active_id: ref(active?.id ?? null),
    active_card: shallowRef(active),
    next_card: shallowRef(next),
    dispatch: vi.fn()
  }
  const content_map = shallowRef(content)
  const resolution = {
    schedulerFor: vi.fn((deck_id) => SCHEDULERS[deck_id] ?? SCHEDULERS[1]),
    startingSideFor: vi.fn((deck_id) => (deck_id === 2 ? 'back' : 'front'))
  }
  const awaitFlip = vi.fn().mockResolvedValue(undefined)
  const handoff = { awaitFlip, startHandoff: vi.fn(), endHandoff: vi.fn() }
  const drained = vi.fn().mockResolvedValue(undefined)

  store.dispatch.mockImplementation(() => {
    store.active_card.value = store.next_card.value
    store.active_id.value = store.next_card.value?.id ?? null
  })

  const study = useActiveCardStudy({
    store,
    content: () => content_map.value,
    resolution,
    handoff,
    drained
  })

  return { study, store, content_map, resolution, awaitFlip, handoff, drained }
}

beforeEach(() => {
  mockEmitSfx.mockClear()
  mockFlip.mockClear()
  mockResetSides.mockClear()
  mockScheduleGrade.mockClear()
  current_card_side.value = 'front'
  captured.sides = null
  captured.preview = null
})

describe('card sides wiring', () => {
  test("resolves each card's starting side through the deck resolution", () => {
    const { resolution } = makeStudy()

    expect(captured.sides.startingSideFor).toBe(resolution.startingSideFor)
  })

  test('tracks the store active card', () => {
    const { store } = makeStudy()

    store.active_card.value = { id: 9, deck_id: 1 }

    expect(captured.sides.activeCard()).toBe(store.active_card.value)
  })
})

describe('onCardReviewed', () => {
  test('is a no-op when there is no active card id', async () => {
    const { study } = makeStudy({ active: { id: undefined, deck_id: 1 } })

    await study.onCardReviewed(Rating.Good)

    expect(mockScheduleGrade).not.toHaveBeenCalled()
  })

  test('is a no-op when the session is not studying', async () => {
    const { study, store } = makeStudy()
    store.state.value = 'summary'

    await study.onCardReviewed(Rating.Good)

    expect(mockScheduleGrade).not.toHaveBeenCalled()
  })

  test('schedules the active card and dispatches the grade', async () => {
    const { study, store } = makeStudy()
    const graded = store.active_card.value

    await study.onCardReviewed(Rating.Good)

    expect(mockScheduleGrade).toHaveBeenCalledWith(
      graded,
      SCHEDULERS[1],
      Rating.Good,
      expect.any(Date)
    )
    expect(store.dispatch).toHaveBeenCalledOnce()
  })

  test("schedules against the active card's own deck", async () => {
    const { study, resolution } = makeStudy({ active: { id: 1, deck_id: 2 } })

    await study.onCardReviewed(Rating.Good)

    expect(resolution.schedulerFor).toHaveBeenCalledWith(2)
    expect(mockScheduleGrade.mock.calls[0][1]).toBe(SCHEDULERS[2])
  })

  test('grades first, then flips the incoming card to its own starting side', async () => {
    const { study, store, awaitFlip } = makeStudy({ next: { id: 2, deck_id: 2 } })

    await study.onCardReviewed(Rating.Good)

    expect(awaitFlip).toHaveBeenCalledWith('back')
    expect(store.dispatch.mock.invocationCallOrder[0]).toBeLessThan(
      awaitFlip.mock.invocationCallOrder[0]
    )
  })

  test('hands the preview off to the incoming card once graded', async () => {
    const { study, store, handoff } = makeStudy({ next: { id: 2, deck_id: 1 } })

    await study.onCardReviewed(Rating.Good)

    expect(handoff.startHandoff).toHaveBeenCalledOnce()
    expect(store.dispatch.mock.invocationCallOrder[0]).toBeLessThan(
      handoff.startHandoff.mock.invocationCallOrder[0]
    )
  })

  test('holds the flip until the award announcements drain', async () => {
    const { study, awaitFlip, drained } = makeStudy({ next: { id: 2, deck_id: 1 } })
    let drain
    drained.mockReturnValueOnce(new Promise((resolve) => (drain = resolve)))

    const reviewed = study.onCardReviewed(Rating.Good)
    await Promise.resolve()

    expect(awaitFlip).not.toHaveBeenCalled()

    drain()
    await reviewed

    expect(awaitFlip).toHaveBeenCalledOnce()
  })

  test('skips the handoff, the drain, and the flip when there is no next card', async () => {
    const { study, awaitFlip, handoff, drained } = makeStudy()

    await study.onCardReviewed(Rating.Good)

    expect(mockScheduleGrade).toHaveBeenCalledOnce()
    expect(handoff.startHandoff).not.toHaveBeenCalled()
    expect(drained).not.toHaveBeenCalled()
    expect(awaitFlip).not.toHaveBeenCalled()
  })

  test('reviews nothing while the session is ending', async () => {
    const { study, store } = makeStudy()
    store.is_ending.value = true

    await study.onCardReviewed(Rating.Good)

    expect(mockScheduleGrade).not.toHaveBeenCalled()
  })

  test('ends the handoff without a flip when the session stops during the announcements', async () => {
    const { study, store, awaitFlip, handoff, drained } = makeStudy({
      next: { id: 2, deck_id: 1 }
    })
    drained.mockImplementationOnce(async () => {
      store.state.value = 'summary'
    })

    await study.onCardReviewed(Rating.Good)

    expect(awaitFlip).not.toHaveBeenCalled()
    expect(handoff.endHandoff).toHaveBeenCalledOnce()
  })

  test('ends the handoff without a flip when the incoming card is no longer active', async () => {
    const { study, store, awaitFlip, handoff, drained } = makeStudy({
      next: { id: 2, deck_id: 1 }
    })
    drained.mockImplementationOnce(async () => {
      store.active_card.value = { id: 3, deck_id: 1 }
    })

    await study.onCardReviewed(Rating.Good)

    expect(awaitFlip).not.toHaveBeenCalled()
    expect(handoff.endHandoff).toHaveBeenCalledOnce()
  })
})

describe('startSession', () => {
  test('plays the intro, resets the sides, and starts the record', () => {
    const { study, store } = makeStudy()

    study.startSession()

    expect(mockEmitSfx).toHaveBeenCalledWith('session.intro')
    expect(mockResetSides).toHaveBeenCalledOnce()
    expect(store.dispatch).toHaveBeenCalledWith(start)
  })

  test('silent skips the intro', () => {
    const { study, store } = makeStudy()

    study.startSession({ silent: true })

    expect(mockEmitSfx).not.toHaveBeenCalledWith('session.intro')
    expect(store.dispatch).toHaveBeenCalledWith(start)
  })
})

describe('display_side', () => {
  test('shows the current side while studying', () => {
    current_card_side.value = 'back'
    const { study } = makeStudy()

    expect(study.display_side.value).toBe('back')
  })

  test.each(['cover', 'summary', 'loading'])('shows the cover in %s', (lifecycle) => {
    const { study, store } = makeStudy()
    store.state.value = lifecycle

    expect(study.display_side.value).toBe('cover')
  })
})

describe('flipCurrentCard', () => {
  test('flips the active card', () => {
    const { study } = makeStudy()

    study.flipCurrentCard()

    expect(mockFlip).toHaveBeenCalledOnce()
  })

  test('does nothing while the session is ending', () => {
    const { study, store } = makeStudy()
    store.is_ending.value = true

    study.flipCurrentCard()

    expect(mockFlip).not.toHaveBeenCalled()
  })
})

describe('rating preview', () => {
  const card = { id: 301, deck_id: 2, review: null }

  test("previews the active card against its own deck's scheduler", () => {
    makeStudy({ active: card, content: new Map([[card.id, card]]) })

    const preview = captured.preview()
    const now = new Date()
    const expected = SCHEDULERS[2].repeat(createEmptyCard(now), now)

    expect(preview[Rating.Good].card.scheduled_days).toBe(expected[Rating.Good].card.scheduled_days)
  })

  test('is undefined when there is no active card', () => {
    makeStudy({ active: undefined })

    expect(captured.preview()).toBeUndefined()
  })

  test('stays frozen while the same card stays active', () => {
    const { store, resolution } = makeStudy({ active: card, content: new Map([[card.id, card]]) })

    const first = captured.preview()
    store.active_card.value = { ...card }
    store.next_card.value = { id: 302, deck_id: 1 }
    const second = captured.preview()

    expect(second).toBe(first)
    expect(resolution.schedulerFor).toHaveBeenCalledOnce()
  })

  test('recomputes when the active id changes', () => {
    const other = { id: 302, deck_id: 1, review: null }
    const { store } = makeStudy({
      active: card,
      content: new Map([
        [card.id, card],
        [other.id, other]
      ])
    })

    const first = captured.preview()
    store.active_id.value = other.id

    expect(captured.preview()).not.toBe(first)
  })
})
