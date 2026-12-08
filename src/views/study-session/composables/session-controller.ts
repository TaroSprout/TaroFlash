import { useSessionPorts } from './use-session-ports'
import { provideSessionPrefs, useSessionPrefs } from './session-prefs'
import { useStudySession } from './use-study-session'
import { useRatingTimes } from './rating-times'
import { useSessionChrome } from './session-page'
import { provideStudySessionContext, type StudySessionContext } from './study-session-context'
import { buildDeckResolution } from '../deck-resolution'
import { useRoundLoadout, useSessionEarnings, useStudyRewardsPort } from './use-study-rewards'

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

  const study = useStudySession(deck_ids, ports)
  const { view } = study

  const session_earnings = useSessionEarnings(
    () => view.session_clips.value,
    () => rewards.enabled()
  )

  const round_loadout = useRoundLoadout(rewards)

  const decks = buildDeckResolution(() => view.decks.value)

  const rating_times = useRatingTimes(view.rating_preview)

  const chrome = useSessionChrome(view.position, view.decks)

  const context: StudySessionContext = {
    view: { ...view, rating_times, round_loadout },
    dispatch: study.dispatch,
    decks,
    handles: study.handles,
    chrome
  }

  return { context, prefs, session_earnings }
}
