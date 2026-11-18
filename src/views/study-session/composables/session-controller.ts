import { computed, inject, provide, ref, shallowRef, watch, type InjectionKey } from 'vue'
import { type Grade } from 'ts-fsrs'
import { useSessionEngine } from './session-engine'
import { useCardPreview } from './card-preview'
import { useCardEdit } from './card-edit'
import { useActiveCardActions } from './card-actions'
import { useSessionCards } from './session-cards'
import { useSessionPrefs } from './session-prefs'
import { useRatingTimes } from './rating-times'
import { useSummarySelection } from './summary-selection'
import { usePersistedSession } from '@/composables/study-session'
import { buildDeckResolution, provideDeckResolution } from '../deck-resolution'
import { useFlushDeckReviews, useCloseStudySessionMutation } from '@/api/reviews'
import { useSessionEarningsQuery, type SessionEarnings } from '@/api/rewards'
import { useCapabilities } from '@/api/capabilities'
import type { PersistedSession } from '@/composables/study-session'
import type { SummaryCategory } from '../session-summary/aggregate'

export type StudySessionController = ReturnType<typeof useStudySessionController>

/** The mounted study card's imperative surface: fling it off-screen, and read its element. */
type ActiveCardHandle = {
  fling: (grade: Grade) => void
  el: () => HTMLElement | undefined
}

/** The mounted summary card editor's imperative surface: flip the card being edited. */
type SummaryEditorHandle = {
  flip: () => void
}

const StudySessionControllerKey: InjectionKey<StudySessionController> = Symbol(
  'study-session.controller'
)

type UseStudySessionControllerOptions = {
  deck_ids: number[]
  onClosed: () => void
}

/**
 * The session's composition root: wires the deck resolution, the deck-blind
 * engine, card edit/preview/actions, review flushing, and the prefs seam, then
 * provides the whole thing to the subtree. Called once by the modal root
 * (`study-session/index.vue`); the header and the studying view read the same
 * instance via inject rather than duplicating it.
 */
export function provideStudySessionController(options: UseStudySessionControllerOptions) {
  const controller = useStudySessionController(options)
  provide(StudySessionControllerKey, controller)
  return controller
}

export function useInjectedStudySessionController(): StudySessionController {
  const controller = inject(StudySessionControllerKey)

  if (!controller) throw new Error('No StudySessionController provided above this component')

  return controller
}

function useStudySessionController({ deck_ids, onClosed }: UseStudySessionControllerOptions) {
  const persisted_session = usePersistedSession()
  const flushDeckReviews = useFlushDeckReviews()
  const closeSession = useCloseStudySessionMutation()
  const { isLive } = useCapabilities()

  /** This sitting's identity: minted fresh on seed, reused from the snapshot on restore. */
  const session_id = ref('')

  /** Set on a refresh-restore that lands straight in an already-finished summary — guards close from re-firing there. */
  const restored_into_summary = ref(false)

  const restored_earnings = useSessionEarningsQuery(() =>
    restored_into_summary.value && isLive('session_rewards', false) ? session_id.value : undefined
  )

  /** The session's completion-bonus payout: from the close call's own response on a fresh finish, or re-read on a restore into an already-finished summary. Null until read, or when the reward capability isn't live for this member. */
  const session_earnings = computed<SessionEarnings | null>(() => {
    if (restored_into_summary.value) return restored_earnings.data.value ?? null

    return closeSession.data.value ?? null
  })

  const resolution = buildDeckResolution(
    () => sessionDecks.value,
    () => multi_deck_ordering.value
  )
  provideDeckResolution(resolution)

  const engine = useSessionEngine({
    schedulerFor: resolution.schedulerFor,
    startingSideFor: resolution.startingSideFor,
    orderCards: resolution.orderCards,
    sessionId: () => session_id.value,
    onChange: persist
  })

  const { next_card_side, preview_style, onDragProgress, onNextCardFlipped, awaitFlip } =
    useCardPreview(engine.next_card)

  const {
    editing,
    saving,
    start: startEdit,
    stop: stopEdit,
    update: onEditUpdate
  } = useCardEdit(engine.active_card, () => engine.active_card.value?.deck_id, engine.updateCard)

  const { onMove, onDelete } = useActiveCardActions({
    active_card: engine.active_card,
    deck_id: () => engine.active_card.value?.deck_id,
    onRemoved: engine.dropCard
  })

  const { loading, sessionDecks } = useSessionCards({
    deckIds: () => deck_ids,
    seed: onSeed,
    restore: onRestore,
    onMissingDeck: onClosed
  })

  const {
    show_all_ratings,
    show_rating_buttons,
    show_button_preview,
    show_card_preview,
    multi_deck_ordering,
    is_default: prefs_are_default,
    toggleRatings,
    resetToDefaults
  } = useSessionPrefs()

  const active_page = ref<'settings' | null>(null)
  const summary_category = ref<SummaryCategory | null>(null)

  const active_card_handle = shallowRef<ActiveCardHandle | null>(null)
  const summary_editor_handle = shallowRef<SummaryEditorHandle | null>(null)

  const rating_times = useRatingTimes(() => engine.active_card_preview.value)

  const can_edit = computed(() => !loading.value && !editing.value && !engine.is_cover.value)

  /** Open the in-pager settings page (reachable only mid-study). */
  function openSettings() {
    active_page.value = 'settings'
  }

  /** Return from the settings page to studying. */
  function closeSettings() {
    active_page.value = null
  }

  /** Open the summary's per-category card page (reachable only from the summary). */
  function openSummaryCategory(category: SummaryCategory) {
    summary_category.value = category
  }

  /** Return from a category page to the summary's stats list. */
  function closeSummaryCategory() {
    summary_category.value = null
  }

  const {
    category_cards: summary_category_cards,
    selection: summary_selection,
    editing_card: summary_editing_card,
    edit_saving: summary_edit_saving,
    startEdit: startSummaryEdit,
    stopEdit: stopSummaryEdit,
    onEditUpdate: onSummaryEditUpdate,
    selectAll: selectAllSummaryCards,
    onDeleteSelected: onDeleteSummarySelected,
    onMoveSelected: onMoveSummarySelected,
    onDeleteCard: onDeleteSummaryCard,
    onMoveCard: onMoveSummaryCard,
    onSelectCard: onSelectSummaryCard
  } = useSummarySelection({
    cards: engine.cards,
    results: engine.results,
    category: summary_category,
    thresholdFor: resolution.thresholdFor,
    updateCard: engine.updateCard,
    dropCard: engine.dropCard,
    closeCategory: closeSummaryCategory
  })

  /**
   * Persistence lives here, not in the engine — the engine is deck-blind, and
   * only the controller knows the deck ids to reopen with. Called via the
   * engine's `onChange` after every state-changing mutation, since its
   * shallowRefs are mutated in place (a watch wouldn't fire).
   */
  function persist() {
    persisted_session.value = {
      session_id: session_id.value,
      deck_ids,
      card_ids: engine.cards.value.map((c) => c.id),
      // Only durably-saved reviews persist — an unconfirmed save is re-served as unreviewed on resume.
      results: engine.durableResults(),
      completed: engine.state.value === 'summary'
    }
  }

  /** A fresh sitting: mint a new identity before the engine seeds its queue. */
  function onSeed(cards: Card[]) {
    session_id.value = crypto.randomUUID()
    engine.setCards(cards)
  }

  /** Shell close button + modal backdrop / esc handler. */
  function requestClose() {
    if (engine.is_cover.value || engine.reviewed_count.value === 0) {
      onClosed()
      return
    }

    engine.state.value = 'summary'
  }

  /** A refresh-restore drops the user straight back into the card they were on. */
  function onRestore(raw: Card[], persisted: PersistedSession) {
    session_id.value = persisted.session_id
    restored_into_summary.value = persisted.completed
    engine.restoreCards(raw, {
      card_ids: persisted.card_ids,
      results: persisted.results,
      completed: persisted.completed
    })
    if (engine.state.value !== 'summary') engine.startSession({ silent: true })
  }

  async function onCardReviewed(grade?: Grade) {
    if (!engine.active_card.value?.id || engine.state.value !== 'studying') return

    if (engine.next_card.value) {
      await awaitFlip(engine.startingSideForCard(engine.next_card.value))
    }

    engine.reviewCard(grade)
  }

  function registerActiveCard(handle: ActiveCardHandle) {
    active_card_handle.value = handle
  }

  /** Only the card that registered clears its own handle, so a card leaving after its replacement mounted can't drop the live one. */
  function unregisterActiveCard(handle: ActiveCardHandle) {
    if (active_card_handle.value === handle) active_card_handle.value = null
  }

  function flingActiveCard(grade: Grade) {
    active_card_handle.value?.fling(grade)
  }

  function activeCardEl() {
    return active_card_handle.value?.el()
  }

  function registerSummaryEditor(handle: SummaryEditorHandle) {
    summary_editor_handle.value = handle
  }

  function unregisterSummaryEditor(handle: SummaryEditorHandle) {
    if (summary_editor_handle.value === handle) summary_editor_handle.value = null
  }

  function flipSummaryEditingCard() {
    summary_editor_handle.value?.flip()
  }

  // The session ends once `state` reaches `summary` — flush queued reviews and close, once, unless restoring into an already-finished summary.
  watch(
    () => engine.state.value,
    (state) => {
      if (state !== 'summary') return

      flushDeckReviews(deck_ids)
      if (!restored_into_summary.value) closeSession.mutate(session_id.value)
    }
  )

  return {
    state: engine.state,
    cards: engine.cards,
    display_side: engine.display_side,
    current_index: engine.current_index,
    active_card: engine.active_card,
    active_card_preview: engine.active_card_preview,
    rating_times,
    reviewed_count: engine.reviewed_count,
    is_starting_side: engine.is_starting_side,
    results: engine.results,
    next_card: engine.next_card,
    next_card_side,
    preview_style,
    is_cover: engine.is_cover,
    loading,
    sessionDecks,
    session_earnings,
    show_all_ratings,
    show_rating_buttons,
    show_button_preview,
    show_card_preview,
    multi_deck_ordering,
    prefs_are_default,
    active_page,
    summary_category,
    summary_category_cards,
    summary_selection,
    summary_editing_card,
    summary_edit_saving,
    editing,
    saving,
    can_edit,
    startSession: engine.startSession,
    flipCurrentCard: engine.flipCurrentCard,
    onDragProgress,
    onNextCardFlipped,
    onEditUpdate,
    stopEdit,
    startEdit,
    onMove,
    onDelete,
    toggleRatings,
    resetToDefaults,
    openSettings,
    closeSettings,
    openSummaryCategory,
    closeSummaryCategory,
    startSummaryEdit,
    stopSummaryEdit,
    onSummaryEditUpdate,
    selectAllSummaryCards,
    onDeleteSummarySelected,
    onMoveSummarySelected,
    onDeleteSummaryCard,
    onMoveSummaryCard,
    onSelectSummaryCard,
    requestClose,
    onCardReviewed,
    registerActiveCard,
    unregisterActiveCard,
    flingActiveCard,
    activeCardEl,
    registerSummaryEditor,
    unregisterSummaryEditor,
    flipSummaryEditingCard
  }
}
