import { computed } from 'vue'
import { createEmptyCard, type Grade, type RecordLog } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { useSessionRecordStore } from './session-record-store'
import { useSessionEffects } from './session-effects'
import { useCardContent } from './card-content'
import { useCardSides } from './card-sides'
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
import { useStudyRewards } from './use-study-rewards'
import { useSessionPersistence } from './use-session-persistence'
import { drop, start, stop } from '../session-record'
import { grade, scheduleGrade } from '../session-grading'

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
  const study_rewards = useStudyRewards({ record: () => store.record.value })

  const resolution = buildDeckResolution(
    () => sessionDecks.value,
    () => prefs.multi_deck_ordering.value
  )
  provideDeckResolution(resolution)

  const content = useCardContent()

  const store = useSessionRecordStore({
    content: () => content.cards.value,
    run: (effects) => runner.run(effects),
    onChange: () => persistence.persist()
  })

  const runner = useSessionEffects({
    dispatch: store.dispatch,
    record: () => store.record.value,
    award: study_rewards.award
  })

  const sides = useCardSides({
    startingSideFor: resolution.startingSideFor,
    activeCard: () => store.active_card.value
  })

  const persistence = useSessionPersistence({
    deck_ids,
    store,
    content,
    orderCards: resolution.orderCards,
    startSession
  })

  const { next_card_side, preview_style, onDragProgress, onNextCardFlipped, awaitFlip } =
    useCardPreview(store.next_card)

  const { saving, update: onEditUpdate } = useCardEdit(
    store.active_card,
    () => store.active_card.value?.deck_id,
    content.updateCard
  )

  const { onMove, onDelete } = useActiveCardActions({
    active_card: store.active_card,
    deck_id: () => store.active_card.value?.deck_id,
    onRemoved: dropCard
  })

  const { loading, sessionDecks } = useSessionCards({
    deckIds: () => deck_ids,
    seed: persistence.onSeed,
    restore: persistence.onRestore,
    onMissingDeck: onClosed
  })

  const prefs = useSessionPrefs()

  const nav = useSessionNavigator({
    state: store.state,
    active_card_id: () => store.active_card.value?.id,
    loading,
    reviewed_count: store.reviewed_count,
    stop: () => store.dispatch(stop),
    exit: onClosed
  })

  const active_card_handle = useActiveCardHandle()

  const summary = useSummarySelection({
    cards: store.cards,
    results: store.results,
    category: nav.open_category,
    is_selecting: nav.is_selecting,
    editing_card_id: nav.summary_editing_card_id,
    thresholdFor: resolution.thresholdFor,
    updateCard: content.updateCard,
    dropCard,
    openCategory: nav.openCategory,
    enterSelection: nav.enterSelection,
    exitSelection: nav.exitSelection,
    closeCategory: nav.closeCategory
  })

  const display_side = computed<CardSide>(() =>
    store.state.value === 'studying' ? sides.current_card_side.value : 'cover'
  )

  const active_card_preview = computed<RecordLog | undefined>(() => {
    const id = store.active_id.value
    const card = id === null ? undefined : content.cards.value.get(id)

    if (!card) return undefined

    const now = new Date()
    const review = card.review ?? (createEmptyCard(now) as Review)
    return resolution.schedulerFor(card.deck_id).repeat(review, now)
  })

  const rating_times = useRatingTimes(() => active_card_preview.value)

  async function onCardReviewed(grade: Grade) {
    if (!canReview()) return

    if (store.next_card.value) {
      await awaitFlip(sides.startingSideForCard(store.next_card.value))
    }

    if (!canReview()) return

    reviewActiveCard(grade)
  }

  function reviewActiveCard(rating: Grade) {
    const card = store.active_card.value

    if (!card) return

    const scheduler = resolution.schedulerFor(card.deck_id)
    const now = new Date()
    const scheduled = scheduleGrade(card, scheduler, rating, now)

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

  function dropCard(card_id: number) {
    store.dispatch((record) => drop(record, card_id))
  }

  function canReview() {
    return (
      !!store.active_card.value?.id && store.state.value === 'studying' && !store.is_ending.value
    )
  }

  function flipEditingCard() {
    if (nav.summary_editing_card_id.value !== null) summary.flipEditor()
    else flipCurrentCard()
  }

  return {
    navigator: nav,
    study: {
      cards: store.cards,
      display_side,
      current_index: store.current_index,
      active_card: store.active_card,
      next_card: store.next_card,
      is_cover: store.is_cover,
      startSession,
      flipCurrentCard,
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
    results: store.results,
    sessionDecks,
    session_earnings: study_rewards.earnings,
    onMove,
    onDelete,
    flipEditingCard
  }
}
