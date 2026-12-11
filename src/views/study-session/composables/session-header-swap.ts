import { useMotionStore } from '@/stores/motion'
import { headerSwap } from '@/utils/animations/header-swap'
import type { SessionIntent } from '../machine/session-inputs'
import { headerFades } from '../session-screen-move'
import { useStudySessionContext } from './study-session-context'

export function useSessionHeaderSwap() {
  const { chrome, dispatch } = useStudySessionContext()
  const motion = useMotionStore()

  const swap = headerSwap({
    fades: () => headerFades(chrome.chrome_move.value),
    instant: () => motion.prefers_reduced_motion
  })

  function intend(intent: SessionIntent) {
    dispatch({ type: 'intent', intent })
  }

  return { swap, intend }
}
