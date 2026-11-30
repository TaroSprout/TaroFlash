import { useSessionPorts, useStudySession } from './use-study-session'
import {
  faceValues,
  useSessionCardWrites,
  type CardFace,
  type SessionCardWrites
} from './session-card-writes'
import { provideSessionPrefs, useSessionPrefs } from './session-prefs'
import { useSummarySelection, type SummarySelection } from './summary-selection'
import {
  useSessionPresenter,
  type PresenterViewRefs,
  type UseSessionPresenter
} from './use-session-presenter'
import { useRatingTimes } from './rating-times'
import { provideStudySessionContext, type StudySessionContext } from './study-session-context'
import { buildDeckResolution } from '../deck-resolution'
import { useStudyRewards } from './use-study-rewards'
import { recordOf } from '../session-progress'
import type { SessionIntent } from '../session-presenter'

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
  const store = useStudySession()
  const study_rewards = useStudyRewards({ record: () => recordOf(store.session.value) })

  const ports = useSessionPorts({
    deck_ids,
    ordering: () => prefs.multi_deck_ordering.value,
    award: study_rewards.award,
    exit: onClosed
  })
  const engine = store.connect(deck_ids, ports)

  const presenter = useSessionPresenter(engine, {
    session: engine.dispatch,
    rewarding: study_rewards.isRewarding,
    clock: ports.clock
  })
  const { view } = presenter

  const decks = buildDeckResolution(() => view.decks.value)

  const writes = useSessionCardWrites((intent) => presenter.dispatch({ type: 'intent', intent }))
  const active = activeCardWritesOf(view, writes)

  const summary = useSessionSummary(presenter, decks.thresholdFor, writes)
  const rating_times = useRatingTimes(view.rating_preview)

  const context: StudySessionContext = {
    view: { ...view, rating_times },
    dispatch: presenter.dispatch,
    decks,
    ...summarySlotsOf(summary, presenter),
    writes: { active, summary: summaryWritesOf(summary) }
  }

  function flipEditingCard() {
    if (view.summary_editing_card_id.value !== null) summary.flipEditor()
    else presenter.dispatch({ type: 'intent', intent: { kind: 'flip' } })
  }

  return {
    context,
    prefs,
    session_earnings: study_rewards.earnings,
    payout_tally: view.payout_tally,
    flipEditingCard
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
  presenter: UseSessionPresenter,
  thresholdFor: (deck_id?: number) => number,
  writes: SessionCardWrites
): SummarySelection {
  function intend(intent: SessionIntent) {
    presenter.dispatch({ type: 'intent', intent })
  }

  return useSummarySelection({
    cards: presenter.view.cards,
    results: presenter.view.results,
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
  view: PresenterViewRefs,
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

  return { onEditUpdate, onMove, onDelete }
}
