import { useSessionRecordStore } from './session-record-store'
import { useSessionEffects } from './session-effects'
import { useCardContent } from './card-content'
import { useActiveCardStudy } from './active-card-study'
import { useCardPreview } from './card-preview'
import { useCardHandoff } from './card-handoff'
import { useCardEdit } from './card-edit'
import { useActiveCardActions } from './card-actions'
import { useSessionCards } from './session-cards'
import { provideSessionPrefs, useSessionPrefs } from './session-prefs'
import { provideSummarySelection, useSummarySelection } from './summary-selection'
import { provideSessionNavigator, useSessionNavigator } from './session-navigator'
import { provideSessionStudy, useActiveCardHandle } from './session-study'
import { buildDeckResolution, provideDeckResolution } from '../deck-resolution'
import { useStudyRewards } from './use-study-rewards'
import { useAwardAnnouncer } from './award-announcer'
import { useSessionPersistence } from './use-session-persistence'
import { drop, stop } from '../session-record'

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
  const announcer = useAwardAnnouncer({ isLive: study_rewards.isRewarding })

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
    award: study_rewards.award,
    announce: announcer.enqueue
  })

  const card_handoff = useCardHandoff({
    next_card: store.next_card,
    active_card: store.active_card
  })

  const preview = useCardPreview({
    previewed_id: () => card_handoff.preview_card.value?.id,
    covered_by: () => announcer.current.value?.key
  })

  const active = useActiveCardStudy({
    store,
    content: () => content.cards.value,
    resolution,
    handoff: card_handoff,
    drained: announcer.drained
  })

  const persistence = useSessionPersistence({
    deck_ids,
    store,
    content,
    orderCards: resolution.orderCards,
    startingSideFor: resolution.startingSideFor,
    startSession: active.startSession
  })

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
    onMissingDeck: exit
  })

  const prefs = useSessionPrefs()

  const nav = useSessionNavigator({
    state: store.state,
    active_card_id: () => store.active_card.value?.id,
    loading,
    reviewed_count: store.reviewed_count,
    stop: () => store.dispatch(stop),
    exit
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

  function exit() {
    persistence.release()
    onClosed()
  }

  function dropCard(card_id: number) {
    store.dispatch((record) => drop(record, card_id))
  }

  function flipEditingCard() {
    if (nav.summary_editing_card_id.value !== null) summary.flipEditor()
    else active.flipCurrentCard()
  }

  return {
    navigator: nav,
    study: {
      cards: store.cards,
      display_side: active.display_side,
      current_index: store.current_index,
      active_card: store.active_card,
      next_card: store.next_card,
      is_cover: store.is_cover,
      startSession: active.startSession,
      flipCurrentCard: active.flipCurrentCard,
      next_card_side: card_handoff.next_card_side,
      preview_card: card_handoff.preview_card,
      handoff: card_handoff.handoff,
      preview_style: preview.preview_style,
      onDragProgress: preview.onDragProgress,
      onNextCardFlipped: card_handoff.onNextCardFlipped,
      settleFlip: card_handoff.settleFlip,
      announcement: announcer.current,
      onAnnouncementDone: announcer.settle,
      loading,
      rating_times: active.rating_times,
      saving,
      onEditUpdate,
      onCardReviewed: active.onCardReviewed,
      ...active_card_handle
    },
    summary,
    prefs,
    results: store.results,
    sessionDecks,
    session_earnings: study_rewards.earnings,
    onMove,
    onDelete,
    flipEditingCard,
    exit
  }
}
