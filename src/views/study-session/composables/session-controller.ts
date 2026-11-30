import { useSessionPorts } from './use-session-ports'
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
  const study_rewards = useStudyRewards({ held_awards: () => presenter.view.held_awards.value })

  const ports = useSessionPorts({
    deck_ids,
    ordering: () => prefs.multi_deck_ordering.value,
    award: study_rewards.award,
    exit: onClosed
  })

  const presenter = useSessionPresenter(deck_ids, ports, study_rewards.isRewarding)
  const { view } = presenter

  const decks = buildDeckResolution(() => view.decks.value)

  const writes = useSessionCardWrites((intent) => presenter.dispatch({ type: 'intent', intent }))
  const active = activeCardWritesOf(view, writes)

  const summary = useSessionSummary(presenter, writes)
  const rating_times = useRatingTimes(view.rating_preview)

  const context: StudySessionContext = {
    view: { ...view, rating_times },
    dispatch: presenter.dispatch,
    decks,
    handles: summaryHandlesOf(summary, presenter),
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

function summaryHandlesOf(
  summary: SummarySelection,
  presenter: UseSessionPresenter
): StudySessionContext['handles'] {
  return {
    ...presenter.handles,
    registerEditor: summary.registerEditor,
    unregisterEditor: summary.unregisterEditor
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
  writes: SessionCardWrites
): SummarySelection {
  return useSummarySelection({
    cards: presenter.view.cards,
    category_cards: presenter.view.category_cards,
    selected_ids: presenter.view.selected_ids,
    editing_card_id: presenter.view.summary_editing_card_id,
    writes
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
