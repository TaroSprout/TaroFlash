import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { computed, createApp, h, ref, shallowRef } from 'vue'
import { Rating } from 'ts-fsrs'
import {
  provideCardStage,
  useCardStage,
  useInjectedCardStage
} from '@/views/study-session/composables/card-stage'

const { handoff, captured } = vi.hoisted(() => ({
  handoff: {
    startHandoff: vi.fn(),
    endHandoff: vi.fn(),
    awaitFlip: vi.fn(),
    onNextCardFlipped: vi.fn(),
    settleFlip: vi.fn()
  },
  captured: { handoff: null, preview: null }
}))

vi.mock('@/views/study-session/composables/card-handoff', async () => {
  const { ref } = await import('vue')

  return {
    useCardHandoff: (options) => {
      captured.handoff = options
      return {
        next_card_side: ref('cover'),
        preview_card: ref(undefined),
        handoff: ref(false),
        ...handoff
      }
    }
  }
})

vi.mock('@/views/study-session/composables/card-preview', async () => {
  const { ref } = await import('vue')

  return {
    useCardPreview: (options) => {
      captured.preview = options
      return { preview_style: ref({}), onDragProgress: vi.fn() }
    }
  }
})

function makeStage({ active = { id: 1, deck_id: 1 }, next } = {}) {
  const active_card = shallowRef(active)
  const next_card = shallowRef(next)
  const active_card_ref = computed(() => active_card.value)
  const next_card_ref = computed(() => next_card.value)
  const can_review = ref(true)
  const announcement = ref(null)

  const study = {
    canReview: vi.fn(() => can_review.value),
    gradeActiveCard: vi.fn(() => {
      active_card.value = next_card.value
    }),
    startingSideForCard: vi.fn((card) => (card?.deck_id === 2 ? 'back' : 'front'))
  }
  const announcer = {
    current: computed(() => announcement.value),
    settle: vi.fn(),
    drained: vi.fn().mockResolvedValue(undefined)
  }

  const stage = useCardStage({
    active_card: active_card_ref,
    next_card: next_card_ref,
    study,
    announcer
  })

  return { stage, study, announcer, active_card, can_review, announcement }
}

beforeEach(() => {
  Object.values(handoff).forEach((spy) => spy.mockReset())
  handoff.awaitFlip.mockResolvedValue(undefined)
  captured.handoff = null
  captured.preview = null
})

describe('wiring', () => {
  test('hands off between the active and the next card', () => {
    makeStage({ next: { id: 2, deck_id: 1 } })

    expect(captured.handoff.active_card.value).toEqual({ id: 1, deck_id: 1 })
    expect(captured.handoff.next_card.value).toEqual({ id: 2, deck_id: 1 })
  })

  test('the preview is covered by the current announcement', () => {
    const { announcement } = makeStage()

    expect(captured.preview.covered_by()).toBeUndefined()

    announcement.value = { key: 'close-call-1' }

    expect(captured.preview.covered_by()).toBe('close-call-1')
  })

  test('exposes the announcer as the announcement and its settle', () => {
    const { stage, announcer } = makeStage()

    expect(stage.announcement).toBe(announcer.current)
    expect(stage.onAnnouncementDone).toBe(announcer.settle)
  })
})

describe('onCardReviewed', () => {
  test('is a no-op when the active card cannot be reviewed', async () => {
    const { stage, study, can_review } = makeStage({ next: { id: 2, deck_id: 1 } })
    can_review.value = false

    await stage.onCardReviewed(Rating.Good)

    expect(study.gradeActiveCard).not.toHaveBeenCalled()
    expect(handoff.startHandoff).not.toHaveBeenCalled()
  })

  test('grades the active card with the rating', async () => {
    const { stage, study } = makeStage()

    await stage.onCardReviewed(Rating.Good)

    expect(study.gradeActiveCard).toHaveBeenCalledExactlyOnceWith(Rating.Good)
  })

  test('grades first, then flips the incoming card to its own starting side', async () => {
    const { stage, study } = makeStage({ next: { id: 2, deck_id: 2 } })

    await stage.onCardReviewed(Rating.Good)

    expect(handoff.awaitFlip).toHaveBeenCalledWith('back')
    expect(study.gradeActiveCard.mock.invocationCallOrder[0]).toBeLessThan(
      handoff.awaitFlip.mock.invocationCallOrder[0]
    )
  })

  test('hands the preview off to the incoming card once graded', async () => {
    const { stage, study } = makeStage({ next: { id: 2, deck_id: 1 } })

    await stage.onCardReviewed(Rating.Good)

    expect(handoff.startHandoff).toHaveBeenCalledOnce()
    expect(study.gradeActiveCard.mock.invocationCallOrder[0]).toBeLessThan(
      handoff.startHandoff.mock.invocationCallOrder[0]
    )
  })

  test('holds the flip until the award announcements drain', async () => {
    const { stage, announcer } = makeStage({ next: { id: 2, deck_id: 1 } })
    let drain
    announcer.drained.mockReturnValueOnce(new Promise((resolve) => (drain = resolve)))

    const reviewed = stage.onCardReviewed(Rating.Good)
    await Promise.resolve()

    expect(handoff.awaitFlip).not.toHaveBeenCalled()

    drain()
    await reviewed

    expect(handoff.awaitFlip).toHaveBeenCalledOnce()
  })

  test('skips the handoff, the drain, and the flip when there is no next card', async () => {
    const { stage, study, announcer } = makeStage()

    await stage.onCardReviewed(Rating.Good)

    expect(study.gradeActiveCard).toHaveBeenCalledOnce()
    expect(handoff.startHandoff).not.toHaveBeenCalled()
    expect(announcer.drained).not.toHaveBeenCalled()
    expect(handoff.awaitFlip).not.toHaveBeenCalled()
  })

  test('ends the handoff without a flip when the session stops during the announcements', async () => {
    const { stage, announcer, can_review } = makeStage({ next: { id: 2, deck_id: 1 } })
    announcer.drained.mockImplementationOnce(async () => {
      can_review.value = false
    })

    await stage.onCardReviewed(Rating.Good)

    expect(handoff.awaitFlip).not.toHaveBeenCalled()
    expect(handoff.endHandoff).toHaveBeenCalledOnce()
  })

  test('ends the handoff without a flip when the incoming card is no longer active', async () => {
    const { stage, announcer, active_card } = makeStage({ next: { id: 2, deck_id: 1 } })
    announcer.drained.mockImplementationOnce(async () => {
      active_card.value = { id: 3, deck_id: 1 }
    })

    await stage.onCardReviewed(Rating.Good)

    expect(handoff.awaitFlip).not.toHaveBeenCalled()
    expect(handoff.endHandoff).toHaveBeenCalledOnce()
  })
})

describe('active card handle', () => {
  test('flingActiveCard reaches the registered card handle with the given grade', () => {
    const { stage } = makeStage()
    const handle = { fling: vi.fn(), el: vi.fn() }
    stage.registerActiveCard(handle)

    stage.flingActiveCard(Rating.Good)

    expect(handle.fling).toHaveBeenCalledWith(Rating.Good)
  })

  test('flingActiveCard is a no-op when no card is registered', () => {
    const { stage } = makeStage()

    expect(() => stage.flingActiveCard(Rating.Good)).not.toThrow()
  })

  test('activeCardEl reads the registered handle’s el()', () => {
    const { stage } = makeStage()
    const el = document.createElement('div')
    stage.registerActiveCard({ fling: vi.fn(), el: () => el })

    expect(stage.activeCardEl()).toBe(el)
  })

  test('activeCardEl is undefined when no card is registered', () => {
    const { stage } = makeStage()

    expect(stage.activeCardEl()).toBeUndefined()
  })

  test('unregistering a stale handle after a newer one registered leaves the newer handle intact', () => {
    const { stage } = makeStage()
    const old_handle = { fling: vi.fn(), el: vi.fn() }
    const new_handle = { fling: vi.fn(), el: vi.fn() }

    stage.registerActiveCard(old_handle)
    stage.registerActiveCard(new_handle)
    stage.unregisterActiveCard(old_handle)

    stage.flingActiveCard(Rating.Good)

    expect(new_handle.fling).toHaveBeenCalledWith(Rating.Good)
    expect(old_handle.fling).not.toHaveBeenCalled()
  })

  test('unregistering the current handle clears it', () => {
    const { stage } = makeStage()
    const handle = { fling: vi.fn(), el: vi.fn() }
    stage.registerActiveCard(handle)

    stage.unregisterActiveCard(handle)
    stage.flingActiveCard(Rating.Good)

    expect(handle.fling).not.toHaveBeenCalled()
  })
})

describe('provide / inject', () => {
  test('a descendant injects the provided stage', () => {
    const { stage } = makeStage()
    let injected

    const Child = {
      setup() {
        injected = useInjectedCardStage()
        return () => null
      }
    }
    const Parent = {
      setup() {
        provideCardStage(stage)
        return () => h(Child)
      }
    }
    const app = createApp({ render: () => h(Parent) })
    app.mount(document.createElement('div'))

    expect(injected).toBe(stage)
    app.unmount()
  })

  test('throws when nothing was provided above it', () => {
    const Orphan = {
      setup() {
        useInjectedCardStage()
        return () => null
      }
    }
    const app = createApp({ render: () => h(Orphan) })

    expect(() => app.mount(document.createElement('div'))).toThrow('No CardStage provided')
  })
})
