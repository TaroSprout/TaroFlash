import { gsap } from 'gsap'
import { motionTransition } from '@/utils/motion/transition'
import { DURATIONS } from '@/utils/motion/vocabulary'
import { tweenFromUnlessMoving } from './take-over'

const FADE_DURATION = DURATIONS[200].s
const PAGE = 'data-header-page'

export type HeaderSwapOptions = {
  pages: readonly string[]
  page: () => string
  instant: () => boolean
}

type Done = () => void

export function headerSwap({ pages, page, instant }: HeaderSwapOptions) {
  const fade = motionTransition(fadeIn, fadeOut)

  function fadeIn(el: HTMLElement): gsap.core.Tween {
    const duration = instant() ? 0 : FADE_DURATION

    return tweenFromUnlessMoving(
      el,
      { opacity: 0 },
      { opacity: 1, duration, ease: 'out', clearProps: 'opacity' }
    )
  }

  function fadeOut(el: HTMLElement): gsap.core.Tween {
    const duration = instant() ? 0 : FADE_DURATION

    return gsap.to(el, { opacity: 0, duration, ease: 'out' })
  }

  function crosses(from: string | null, to: string | null): boolean {
    if (!from || !to || from === to) return false

    return pages.includes(from) && pages.includes(to)
  }

  function onEnter(el: Element, done: Done) {
    const from = leavingPageBeside(el)
    const to = el.getAttribute(PAGE)

    if (!crosses(from, to)) return done()

    fade.onEnter(el, done)
  }

  function onLeave(el: Element, done: Done) {
    const from = el.getAttribute(PAGE)
    const to = page()

    if (!crosses(from, to)) return done()

    fade.onLeave(el, done)
  }

  return { onEnter, onLeave }
}

function leavingPageBeside(el: Element): string | null {
  const siblings = Array.from(el.parentElement?.children ?? [])
  const leaving = siblings.filter((sibling) => sibling !== el && sibling.hasAttribute(PAGE))

  return leaving.at(-1)?.getAttribute(PAGE) ?? null
}
