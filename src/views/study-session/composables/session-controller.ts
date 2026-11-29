import { computed, type ComputedRef } from 'vue'
import { useSessionPorts, useStudySession, type StudySessionView } from './use-study-session'
import {
  faceValues,
  useSessionCardWrites,
  type CardFace,
  type SessionCardWrites
} from './session-card-writes'
import { provideSessionPrefs, useSessionPrefs } from './session-prefs'
import { useSummarySelection, type SummarySelection } from './summary-selection'
import { useSessionPresenter, type UseSessionPresenter } from './use-session-presenter'
import { useRatingTimes } from './rating-times'
import { provideStudySessionContext, type StudySessionContext } from './study-session-context'
import { buildDeckResolution } from '../deck-resolution'
import { useStudyRewards } from './use-study-rewards'
import { aggregateSession } from '../session-summary/aggregate'
import type { SessionIntent } from '../session-presenter'
import type { PayoutTally } from '@/components/rewards'
import type { CardReviewResult } from '@type/study-session'

type UseStudySessionControllerOptions = {
  deck_ids: number[]
  onClosed: () => void
}

export function provideStudySessionController(options: UseStudySessionControllerOptions) {
  const session = useStudySessionController(options)

  provideStudySessionContext(session.context)
  provideSessionPrefs(session.prefs)

  return session
}

function useStudySessionController({ deck_ids, onClosed }: UseStudySessionControllerOptions) {
  const prefs = useSessionPrefs()
  const view = useStudySession()
  const study_rewards = useStudyRewards({ record: () => view.record.value })

  const ports = useSessionPorts({
    deck_ids,
    ordering: () => prefs.multi_deck_ordering.value,
    award: study_rewards.award,
    exit: onClosed
  })
  const engine = view.connect(deck_ids, ports)
  const dispatch = engine.dispatch

  const decks = buildDeckResolution(() => view.decks.value)

  const presenter = useSessionPresenter(engine, {
    session: dispatch,
    rewarding: study_rewards.isRewarding,
    clock: ports.clock
  })

  const writes = useSessionCardWrites((intent) => presenter.dispatch({ type: 'intent', intent }))
  const active = activeCardWritesOf(view, writes)

  const summary = useSessionSummary(view, presenter, decks.thresholdFor, writes)

  const context: StudySessionContext = {
    view: sessionViewOf(view, presenter),
    dispatch: presenter.dispatch,
    decks,
    ...summarySlotsOf(summary, presenter),
    writes: { active, summary: summaryWritesOf(summary) }
  }

  const payout_tally = usePayoutTally(view.results, decks.thresholdFor)

  function flipEditingCard() {
    if (presenter.view.summary_editing_card_id.value !== null) summary.flipEditor()
    else presenter.dispatch({ type: 'intent', intent: { kind: 'flip' } })
  }

  return {
    context,
    prefs,
    session_earnings: study_rewards.earnings,
    payout_tally,
    flipEditingCard
  }
}

function sessionViewOf(
  view: StudySessionView,
  presenter: UseSessionPresenter
): StudySessionContext['view'] {
  return {
    ...presenter.view,
    cards: view.cards,
    results: view.results,
    decks: view.decks,
    current_index: view.current_index,
    active_card: view.active_card,
    is_cover: view.is_cover,
    can_start: view.can_start,
    loading: view.loading,
    rating_times: useRatingTimes(presenter.view.rating_preview)
  }
}

function summarySlotsOf(
  summary: SummarySelection,
  presenter: UseSessionPresenter
): Pick<StudySessionContext, 'handles' | 'selection'> {
  return {
    handles: {
      ...presenter.handles,
      registerEditor: summary.registerEditor,
      unregisterEditor: summary.unregisterEditor
    },
    selection: {
      category_cards: summary.category_cards,
      selection: summary.selection,
      selectAll: summary.selectAll,
      onSelectCard: summary.onSelectCard,
      onOpenCategory: summary.onOpenCategory,
      toggleSelecting: summary.toggleSelecting
    }
  }
}

function summaryWritesOf(summary: SummarySelection): StudySessionContext['writes']['summary'] {
  return {
    editing_card: summary.editing_card,
    onEditUpdate: summary.onEditUpdate,
    onDeleteSelected: summary.onDeleteSelected,
    onMoveSelected: summary.onMoveSelected,
    onDeleteCard: summary.onDeleteCard,
    onMoveCard: summary.onMoveCard
  }
}

function useSessionSummary(
  view: StudySessionView,
  presenter: UseSessionPresenter,
  thresholdFor: (deck_id?: number) => number,
  writes: SessionCardWrites
): SummarySelection {
  function intend(intent: SessionIntent) {
    presenter.dispatch({ type: 'intent', intent })
  }

  return useSummarySelection({
    cards: view.cards,
    results: view.results,
    category: presenter.view.open_category,
    is_selecting: presenter.view.is_selecting,
    editing_card_id: presenter.view.summary_editing_card_id,
    thresholdFor,
    writes,
    openCategory: (category) => intend({ kind: 'open-category', category }),
    enterSelection: () => intend({ kind: 'enter-selection' }),
    exitSelection: () => intend({ kind: 'exit-selection' })
  })
}

function activeCardWritesOf(
  view: StudySessionView,
  writes: SessionCardWrites
): StudySessionContext['writes']['active'] {
  function onEditUpdate(side: CardFace, text: string) {
    const card = view.active_card.value

    if (!card) return

    const values = faceValues(side, text)

    writes.save(card, values)
  }

  async function onMove() {
    const card = view.active_card.value

    if (card) await writes.move([card])
  }

  async function onDelete() {
    const card = view.active_card.value

    if (card) await writes.remove([card])
  }

  return { saving: view.saving, onEditUpdate, onMove, onDelete }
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
