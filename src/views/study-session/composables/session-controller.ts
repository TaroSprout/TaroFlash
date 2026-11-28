import { type Grade } from 'ts-fsrs'
import { useSessionEngine } from './session-engine'
import { useCardPreview } from './card-preview'
import { useCardEdit } from './card-edit'
import { useActiveCardActions } from './card-actions'
import { useSessionCards } from './session-cards'
import { provideSessionPrefs, useSessionPrefs } from './session-prefs'
import { useRatingTimes } from './rating-times'
import { provideSummarySelection, useSummarySelection } from './summary-selection'
import { provideSessionNavigator, useSessionNavigator } from './session-navigator'
import { provideSessionStudy, useActiveCardHandle } from './session-study'
import { buildDeckResolution, provideDeckResolution } from '../deck-resolution'
import { useFlushDeckReviews, useCloseStudySessionMutation } from '@/api/reviews'
import { useStudyRewards } from './use-study-rewards'
import { useSessionPersistence } from './use-session-persistence'

type UseStudySessionControllerOptions = {
  deck_ids: number[]
  onClosed: () => void
}

export function provideStudySessionController(options: UseStudySessionControllerOptions) {
  const session = useStudySessionController(options)

  provideSessionNavigator(session.navigator)
  provideSessionStudy(session.study)
  provideSummarySelection(session.summary)
  provideSessionPrefs(session.prefs)

  return session
}

function useStudySessionController({ deck_ids, onClosed }: UseStudySessionControllerOptions) {
  const flushDeckReviews = useFlushDeckReviews()
  const closeSession = useCloseStudySessionMutation()

  const study_rewards = useStudyRewards({
    session_id: () => persistence.session_id.value,
    retrievabilityOf
  })

  const resolution = buildDeckResolution(
    () => sessionDecks.value,
    () => prefs.multi_deck_ordering.value
  )
  provideDeckResolution(resolution)

  const engine = useSessionEngine({
    schedulerFor: resolution.schedulerFor,
    startingSideFor: resolution.startingSideFor,
    orderCards: resolution.orderCards,
    sessionId: () => persistence.session_id.value,
    onChange: () => persistence.persist(),
    onEnded: onSessionEnded
  })

  const persistence = useSessionPersistence({ deck_ids, engine, study_rewards })

  const { next_card_side, preview_style, onDragProgress, onNextCardFlipped, awaitFlip } =
    useCardPreview(engine.next_card)

  const { saving, update: onEditUpdate } = useCardEdit(
    engine.active_card,
    () => engine.active_card.value?.deck_id,
    engine.updateCard
  )

  const { onMove, onDelete } = useActiveCardActions({
    active_card: engine.active_card,
    deck_id: () => engine.active_card.value?.deck_id,
    onRemoved: engine.dropCard
  })

  const { loading, sessionDecks } = useSessionCards({
    deckIds: () => deck_ids,
    seed: persistence.onSeed,
    restore: persistence.onRestore,
    onMissingDeck: onClosed
  })

  const prefs = useSessionPrefs()

  const nav = useSessionNavigator({
    state: engine.state,
    active_card_id: () => engine.active_card.value?.id,
    loading,
    reviewed_count: engine.reviewed_count,
    stop: engine.stop,
    exit: onClosed
  })

  const active_card_handle = useActiveCardHandle()

  const rating_times = useRatingTimes(() => engine.active_card_preview.value)

  const summary = useSummarySelection({
    cards: engine.cards,
    results: engine.results,
    category: nav.open_category,
    is_selecting: nav.is_selecting,
    editing_card_id: nav.summary_editing_card_id,
    thresholdFor: resolution.thresholdFor,
    updateCard: engine.updateCard,
    dropCard: engine.dropCard,
    openCategory: nav.openCategory,
    enterSelection: nav.enterSelection,
    exitSelection: nav.exitSelection,
    closeCategory: nav.closeCategory
  })

  async function onCardReviewed(grade?: Grade) {
    if (!canReview()) return

    if (engine.next_card.value) {
      await awaitFlip(engine.startingSideForCard(engine.next_card.value))
    }

    if (!canReview()) return

    const card = engine.active_card.value

    if (card?.id && grade !== undefined) study_rewards.passed(card, grade)
    engine.reviewCard(grade)
  }

  function retrievabilityOf(card: Card): number | undefined {
    if (!card.review) return undefined

    const scheduler = resolution.schedulerFor(card.deck_id)
    const now = new Date()

    return scheduler.get_retrievability(card.review, now, false)
  }

  function canReview() {
    return (
      !!engine.active_card.value?.id && engine.state.value === 'studying' && !engine.is_ending.value
    )
  }

  function onSessionEnded() {
    flushDeckReviews(deck_ids)

    if (persistence.restored_into_summary.value) return

    closeSession.mutate(persistence.session_id.value)
  }

  function flipEditingCard() {
    if (nav.summary_editing_card_id.value !== null) summary.flipEditor()
    else engine.flipCurrentCard()
  }

  return {
    navigator: nav,
    study: {
      cards: engine.cards,
      display_side: engine.display_side,
      current_index: engine.current_index,
      active_card: engine.active_card,
      next_card: engine.next_card,
      is_cover: engine.is_cover,
      startSession: engine.startSession,
      flipCurrentCard: engine.flipCurrentCard,
      next_card_side,
      preview_style,
      onDragProgress,
      onNextCardFlipped,
      loading,
      rating_times,
      saving,
      onEditUpdate,
      onCardReviewed,
      ...active_card_handle
    },
    summary,
    prefs,
    results: engine.results,
    sessionDecks,
    session_earnings: study_rewards.earnings,
    onMove,
    onDelete,
    flipEditingCard
  }
}
