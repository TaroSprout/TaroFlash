import { useMotionStore } from '@/stores/motion'
import { headerSwap } from '@/utils/animations/header-swap'
import type { SessionIntent } from '../session-inputs'
import type { SessionPageName } from '../session-chrome'
import { useStudySessionContext } from './study-session-context'

const DEAL_PAGES: SessionPageName[] = ['round', 'hand']

export function useSessionHeaderSwap() {
  const { chrome, dispatch } = useStudySessionContext()
  const motion = useMotionStore()

  const swap = headerSwap({
    pages: DEAL_PAGES,
    page: () => chrome.header_page.value,
    instant: () => motion.prefers_reduced_motion
  })

  function intend(intent: SessionIntent) {
    dispatch({ type: 'intent', intent })
  }

  const card_menu_handlers = {
    edit: () => intend({ kind: 'edit' }),
    move: () => intend({ kind: 'move-cards', target: { kind: 'active' } }),
    delete: () => intend({ kind: 'delete-cards', target: { kind: 'active' } }),
    settings: () => intend({ kind: 'open-settings' })
  }

  return { swap, intend, card_menu_handlers }
}
