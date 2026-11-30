import { useSessionPorts } from './use-session-ports'
import { provideSessionPrefs, useSessionPrefs } from './session-prefs'
import { useSessionPresenter } from './use-session-presenter'
import { useRatingTimes } from './rating-times'
import { provideStudySessionContext, type StudySessionContext } from './study-session-context'
import { buildDeckResolution } from '../deck-resolution'
import { useSessionEarnings, useStudyRewardsPort } from './use-study-rewards'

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
  const rewards = useStudyRewardsPort()

  const ports = useSessionPorts({
    deck_ids,
    ordering: () => prefs.multi_deck_ordering.value,
    rewards,
    exit: onClosed
  })

  const presenter = useSessionPresenter(deck_ids, ports)
  const { view } = presenter

  const session_earnings = useSessionEarnings(
    () => view.held_awards.value,
    () => rewards.enabled()
  )

  const decks = buildDeckResolution(() => view.decks.value)

  const rating_times = useRatingTimes(view.rating_preview)

  const context: StudySessionContext = {
    view: { ...view, rating_times },
    dispatch: presenter.dispatch,
    decks,
    handles: presenter.handles
  }

  return { context, prefs, session_earnings }
}
