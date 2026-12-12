import { emitSfx } from '@/sfx/bus'
import { clearanceFrom } from '@/layout-context'
import { useMotionStore } from '@/stores/motion'
import { payoutCashOut } from '@/utils/animations/payout-cash'
import { sessionPaneEnter } from '@/utils/animations/session-pane'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import { enterSfxOf } from '../session-screen-move'
import type { StudySessionContext } from './study-session-context'

type Done = () => void

type PayoutSwapContext = Pick<StudySessionContext, 'chrome'>

export function useSessionPayoutSwap({ chrome }: PayoutSwapContext) {
  const { move } = chrome
  const motion = useMotionStore()

  function onEnter(el: Element, done: Done) {
    const enter = sessionPaneEnter({ onStart: playEnterSfx })
    const pop = enter(el as HTMLElement)

    doneWhenSettled(pop, done)
  }

  function onLeave(el: Element, done: Done) {
    const instant = motion.prefers_reduced_motion
    const tick = () => emitSfx('hand.tile')
    const fall = payoutCashOut(el as HTMLElement, { instant, reach: clearanceFrom, tick })

    emitSfx('shop.purchase')

    doneWhenSettled(fall, done)
  }

  function playEnterSfx() {
    const role = enterSfxOf(move.value)

    emitSfx(role)
  }

  return { onEnter, onLeave }
}
