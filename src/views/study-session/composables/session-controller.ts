import { computed, type ComputedRef } from 'vue'
import {
  useSessionPorts,
  useStudySession,
  type SessionDispatch,
  type StudySessionView
} from './use-study-session'
import { useActiveCardStudy } from './active-card-study'
import { provideCardStage, useCardStage } from './card-stage'
import { useCardEdit } from './card-edit'
import { useActiveCardActions } from './card-actions'
import { provideSessionPrefs, useSessionPrefs } from './session-prefs'
import { provideSummarySelection, useSummarySelection } from './summary-selection'
import {
  provideSessionNavigator,
  useSessionNavigator,
  type SessionNavigator
} from './session-navigator'
import { provideSessionStudy, type SessionStudy } from './session-study'
import { buildDeckResolution, provideDeckResolution } from '../deck-resolution'
import { useStudyRewards } from './use-study-rewards'
import { useAwardAnnouncer } from './award-announcer'
import { aggregateSession } from '../session-summary/aggregate'
import type { PayoutTally } from '@/components/rewards'
import type { CardReviewResult } from '@type/study-session'
import type { AwardEffect } from '../session-rewards'

type ActiveCardStudy = ReturnType<typeof useActiveCardStudy>

type ActiveCardEditing = ReturnType<typeof useActiveCardEditing>

type UseStudySessionControllerOptions = {
  deck_ids: number[]
  onClosed: () => void
}

export function provideStudySessionController(options: UseStudySessionControllerOptions) {
  const session = useStudySessionController(options)

  provideSessionNavigator(session.navigator)
  provideSessionStudy(session.study)
  provideCardStage(session.stage)
  provideSummarySelection(session.summary)
  provideSessionPrefs(session.prefs)

  return session
}

function useStudySessionController({ deck_ids, onClosed }: UseStudySessionControllerOptions) {
  const prefs = useSessionPrefs()
  const view = useStudySession()
  const study_rewards = useStudyRewards({ record: () => view.record.value })
  const announcer = useAwardAnnouncer({ isLive: study_rewards.isRewarding })

  const ports = useSessionPorts({
    deck_ids,
    ordering: () => prefs.multi_deck_ordering.value,
    award,
    exit: onClosed
  })
  const dispatch = view.connect(deck_ids, ports)

  const resolution = buildDeckResolution(() => view.decks.value)
  provideDeckResolution(resolution)

  const active = useActiveCardStudy({ view, dispatch, resolution })

  const stage = useCardStage({
    active_card: view.active_card,
    next_card: view.next_card,
    study: active,
    announcer
  })

  const edit = useActiveCardEditing(view, dispatch)

  const nav = useSessionNavigator({
    state: view.state,
    active_card_id: () => view.active_card.value?.id,
    reviewed_count: view.reviewed_count,
    stop: () => dispatch({ type: 'stop' }),
    exit
  })

  const summary = useSessionSummary(view, nav, resolution.thresholdFor, dispatch)

  const payout_tally = usePayoutTally(view.results, resolution.thresholdFor)

  function award(effect: AwardEffect) {
    study_rewards.award(effect)
    announcer.enqueue(effect)
  }

  function exit() {
    dispatch({ type: 'exit' })
  }

  function flipEditingCard() {
    if (nav.summary_editing_card_id.value !== null) summary.flipEditor()
    else active.flipCurrentCard()
  }

  return {
    navigator: nav,
    study: sessionStudyOf(view, active, edit),
    stage,
    summary,
    prefs,
    results: view.results,
    sessionDecks: view.decks,
    session_earnings: study_rewards.earnings,
    payout_tally,
    onMove: edit.onMove,
    onDelete: edit.onDelete,
    flipEditingCard,
    exit
  }
}

function sessionStudyOf(
  view: StudySessionView,
  active: ActiveCardStudy,
  edit: ActiveCardEditing
): SessionStudy {
  return {
    cards: view.cards,
    display_side: active.display_side,
    current_index: view.current_index,
    active_card: view.active_card,
    next_card: view.next_card,
    is_cover: view.is_cover,
    can_start: view.can_start,
    startSession: active.startSession,
    flipCurrentCard: active.flipCurrentCard,
    loading: view.loading,
    rating_times: active.rating_times,
    saving: edit.saving,
    onEditUpdate: edit.onEditUpdate
  }
}

function useSessionSummary(
  view: StudySessionView,
  nav: SessionNavigator,
  thresholdFor: (deck_id?: number) => number,
  dispatch: SessionDispatch
) {
  return useSummarySelection({
    cards: view.cards,
    results: view.results,
    category: nav.open_category,
    is_selecting: nav.is_selecting,
    editing_card_id: nav.summary_editing_card_id,
    thresholdFor,
    dispatch,
    openCategory: nav.openCategory,
    enterSelection: nav.enterSelection,
    exitSelection: nav.exitSelection,
    closeCategory: nav.closeCategory
  })
}

function useActiveCardEditing(view: StudySessionView, dispatch: SessionDispatch) {
  const { saving, update } = useCardEdit(
    view.active_card,
    () => view.active_card.value?.deck_id,
    dispatch
  )

  const { onMove, onDelete } = useActiveCardActions({
    active_card: view.active_card,
    deck_id: () => view.active_card.value?.deck_id,
    onRemoved: (card_id) => dispatch({ type: 'card-removed', card_id })
  })

  return { saving, onEditUpdate: update, onMove, onDelete }
}

function usePayoutTally(
  results: ComputedRef<CardReviewResult[]>,
  thresholdFor: (deck_id?: number) => number
) {
  return computed<PayoutTally>(() => {
    const tally = aggregateSession(results.value, thresholdFor)

    return {
      correct: tally.groups.correct.length,
      total: tally.total,
      new_count: tally.groups.new.length
    }
  })
}
