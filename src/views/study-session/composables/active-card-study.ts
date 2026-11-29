import { computed } from 'vue'
import type { Grade, RecordLog } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { useCardSides } from './card-sides'
import { useRatingTimes } from './rating-times'
import type { SessionDispatch, StudySessionView } from './use-study-session'
import type { DeckResolution } from '../deck-resolution'
import { entryOf, studyCardOf } from '../session-progress'
import { previewGrades } from '../session-grading'
import type { SessionPorts } from '../session-ports'

type ActiveCardStudyDeps = {
  view: Pick<
    StudySessionView,
    'record' | 'content' | 'state' | 'is_ending' | 'active_id' | 'active_card'
  >
  dispatch: SessionDispatch
  resolution: Pick<DeckResolution, 'schedulerFor' | 'startingSideFor'>
  clock: Pick<SessionPorts['clock'], 'now'>
}

export function useActiveCardStudy({ view, dispatch, resolution, clock }: ActiveCardStudyDeps) {
  const sides = useCardSides({
    startingSideFor: resolution.startingSideFor,
    rolledSides: () => view.record.value?.sides ?? {},
    activeCard: () => view.active_card.value
  })

  const active_card_preview = useActiveCardPreview(view, resolution.schedulerFor, clock)
  const rating_times = useRatingTimes(() => active_card_preview.value)

  const display_side = computed<CardSide>(() =>
    view.state.value === 'studying' ? sides.current_card_side.value : 'cover'
  )

  function gradeActiveCard(rating: Grade) {
    if (!view.active_card.value) return

    sides.reset()
    dispatch({ type: 'grade', rating })
  }

  function startSession() {
    emitSfx('session.intro')

    sides.reset()
    dispatch({ type: 'start' })
  }

  function flipCurrentCard() {
    if (view.is_ending.value) return

    sides.flip()
  }

  function canReview() {
    return !!view.active_card.value?.id && view.state.value === 'studying' && !view.is_ending.value
  }

  return {
    display_side,
    rating_times,
    canReview,
    gradeActiveCard,
    startingSideForCard: sides.startingSideForCard,
    startSession,
    flipCurrentCard
  }
}

function useActiveCardPreview(
  view: ActiveCardStudyDeps['view'],
  schedulerFor: DeckResolution['schedulerFor'],
  clock: ActiveCardStudyDeps['clock']
) {
  const active_entry = computed(() => {
    const record = view.record.value
    const id = view.active_id.value

    return record && id !== null ? entryOf(record, id) : undefined
  })

  const active_card_preview = computed<RecordLog | undefined>(() => {
    const id = view.active_id.value
    const card = id === null ? undefined : view.content.value.get(id)

    if (!card) return undefined

    const studied = studyCardOf(card, active_entry.value)
    const scheduler = schedulerFor(card.deck_id)
    const now = clock.now()

    return previewGrades(studied, scheduler, now)
  })

  return active_card_preview
}
