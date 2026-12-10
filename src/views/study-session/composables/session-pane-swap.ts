import { emitSfx } from '@/sfx/bus'
import { useMotionStore } from '@/stores/motion'
import { sessionPaneEnter, sessionPaneLeave } from '@/utils/animations/session-pane'
import { studyDealBeforeEnter, studyDealSwap } from '@/utils/animations/study-deal'
import { doneWhenSettled } from '@/utils/motion/interrupt'
import { dealsIn, enterSfxOf, type SessionMove } from '../session-screen-move'
import { tileInSight } from './hand-sight'
import type { StudySessionContext } from './study-session-context'

type Done = () => void

type PaneSwapContext = Pick<StudySessionContext, 'chrome' | 'dispatch'>

export function useSessionPaneSwap({ chrome, dispatch }: PaneSwapContext) {
  const { move } = chrome
  const motion = useMotionStore()
  const deal = studyDealSwap(() => motion.prefers_reduced_motion, {
    tick: () => emitSfx('hand.tile'),
    seen: tileInSight
  })

  function onBeforeEnter(el: Element) {
    if (dealsIn(move.value)) studyDealBeforeEnter(el)
  }

  function onEnter(el: Element, done: Done) {
    const entered = enteredStudying(move.value, done)

    if (dealsIn(move.value)) return dealEnter(el, entered)

    popEnter(el, entered)
  }

  function dealEnter(el: Element, entered: Done) {
    playEnterSfx()
    deal.onEnter(el, entered)
  }

  function popEnter(el: Element, entered: Done) {
    const enter = sessionPaneEnter({ instant: true, onStart: playEnterSfx })
    const pop = enter(el as HTMLElement)

    doneWhenSettled(pop, entered)
  }

  function onLeave(el: Element, done: Done) {
    if (dealsIn(move.value)) return deal.onLeave(el, done)

    const fade = sessionPaneLeave(el as HTMLElement)

    doneWhenSettled(fade, done)
  }

  function enteredStudying(entering: SessionMove, done: Done): Done {
    if (entering.to.pane !== 'studying') return done

    return () => {
      done()
      dispatch({ type: 'deal-in-done' })
    }
  }

  function playEnterSfx() {
    const role = enterSfxOf(move.value)

    emitSfx(role)
  }

  return { onBeforeEnter, onEnter, onLeave }
}
