import { useMotionStore } from '@/stores/motion'
import { headerSwap } from '@/utils/animations/header-swap'
import type { SessionIntent } from '../session-inputs'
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

  const card_menu_handlers = {
    edit: () => intend({ kind: 'edit' }),
    move: () => intend({ kind: 'move-cards', target: { kind: 'active' } }),
    delete: () => intend({ kind: 'delete-cards', target: { kind: 'active' } })
  }

  return { swap, intend, card_menu_handlers }
}
