import { useSessionPorts } from './use-session-ports'
import { useStudySession } from './use-study-session'
import { useSessionChrome } from './session-page'
import { provideStudySessionContext, type StudySessionContext } from './study-session-context'
import { buildDeckResolution } from '../deck-resolution'
import { usePaperclipBalance, useRoundLoadout, useStudyRewardsPort } from './use-study-rewards'

type UseStudySessionControllerOptions = {
  deck_ids: number[]
  onClosed: () => void
}

export function provideStudySessionController(options: UseStudySessionControllerOptions) {
  const session = useStudySessionController(options)

  provideStudySessionContext(session.context)

  return session
}

function useStudySessionController({ deck_ids, onClosed }: UseStudySessionControllerOptions) {
  const rewards = useStudyRewardsPort()

  const ports = useSessionPorts({
    deck_ids,
    rewards,
    exit: onClosed
  })

  const study = useStudySession(deck_ids, ports)
  const { view } = study

  const paperclip_balance = usePaperclipBalance()

  const round_loadout = useRoundLoadout(rewards)

  const decks = buildDeckResolution(() => view.decks.value)

  const chrome = useSessionChrome(view.position, view.came_from)

  const context: StudySessionContext = {
    view: { ...view, round_loadout },
    dispatch: study.dispatch,
    decks,
    handles: study.handles,
    chrome
  }

  return { context, paperclip_balance }
}
