import { computed } from 'vue'
import { createEmptyCard, type Grade, type RecordLog } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { useCardSides } from './card-sides'
import { useRatingTimes } from './rating-times'
import type { SessionRecordStore } from './session-record-store'
import type { DeckResolution } from '../deck-resolution'
import { start } from '../session-record'
import { entryOf, studyCardOf } from '../session-progress'
import { grade, scheduleGrade } from '../session-grading'

type ActiveCardStudyDeps = {
  store: Pick<
    SessionRecordStore,
    'record' | 'state' | 'is_ending' | 'active_id' | 'active_card' | 'next_card' | 'dispatch'
  >
  content: () => ReadonlyMap<number, Card>
  resolution: Pick<DeckResolution, 'schedulerFor' | 'startingSideFor'>
  awaitFlip: (side: 'front' | 'back') => Promise<void>
}

export function useActiveCardStudy({ store, content, resolution, awaitFlip }: ActiveCardStudyDeps) {
  const sides = useCardSides({
    startingSideFor: resolution.startingSideFor,
    rolledSides: () => store.record.value?.sides ?? {},
    activeCard: () => store.active_card.value
  })

  const active_card_preview = useActiveCardPreview(store, content, resolution.schedulerFor)
  const rating_times = useRatingTimes(() => active_card_preview.value)

  const display_side = computed<CardSide>(() =>
    store.state.value === 'studying' ? sides.current_card_side.value : 'cover'
  )

  async function onCardReviewed(rating: Grade) {
    const reviewing_id = store.active_id.value

    if (!canReview()) return

    await flipInNextCard()

    if (!canReview() || store.active_id.value !== reviewing_id) return

    reviewActiveCard(rating)
  }

  function flipInNextCard() {
    const next = store.next_card.value

    if (!next) return undefined

    const side = sides.startingSideForCard(next)
    return awaitFlip(side)
  }

  function reviewActiveCard(rating: Grade) {
    const card = store.active_card.value

    if (!card) return

    const scheduler = resolution.schedulerFor(card.deck_id)
    const now = new Date()
    const scheduled = scheduleGrade(card, scheduler, rating, now)

    sides.reset()
    store.dispatch((record) => grade(record, scheduled))
  }

  function startSession({ silent = false }: { silent?: boolean } = {}) {
    if (!silent) emitSfx('session.intro')

    sides.reset()
    store.dispatch(start)
  }

  function flipCurrentCard() {
    if (store.is_ending.value) return

    sides.flip()
  }

  function canReview() {
    return (
      !!store.active_card.value?.id && store.state.value === 'studying' && !store.is_ending.value
    )
  }

  return { display_side, rating_times, onCardReviewed, startSession, flipCurrentCard }
}

function useActiveCardPreview(
  store: ActiveCardStudyDeps['store'],
  content: ActiveCardStudyDeps['content'],
  schedulerFor: DeckResolution['schedulerFor']
) {
  const active_entry = computed(() => {
    const record = store.record.value
    const id = store.active_id.value

    return record && id !== null ? entryOf(record, id) : undefined
  })

  const active_card_preview = computed<RecordLog | undefined>(() => {
    const id = store.active_id.value
    const card = id === null ? undefined : content().get(id)

    if (!card) return undefined

    const now = new Date()
    const studied = studyCardOf(card, active_entry.value)
    const review = studied.review ?? (createEmptyCard(now) as Review)
    return schedulerFor(card.deck_id).repeat(review, now)
  })

  return active_card_preview
}
