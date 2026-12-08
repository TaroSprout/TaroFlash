import { gsap } from 'gsap'
import { DURATIONS } from '@/utils/motion/vocabulary'

export const FLY_AWAY_DURATION = 0.5
const FLY_UP = { yPercent: -100, y: '-100vh' }
const FLY_LEFT = { xPercent: -100, x: '-100vw' }
const FLY_RIGHT = { xPercent: 100, x: '100vw' }
const AT_REST = { xPercent: 0, x: 0, yPercent: 0, y: 0 }

const RETURN_DURATION = DURATIONS[300].s
const LINE_FADE_DURATION = DURATIONS[200].s

const STOP = '[data-deal-stop]'
const CENTRED = '[data-centred]'
const LINE = '[data-deal-line]'

export type RoundPathOptions = {
  instant?: boolean
  delay?: number
  onStart?: () => void
}

export function roundPathLeave(
  el: HTMLElement,
  { instant = false }: RoundPathOptions = {}
): gsap.core.Timeline {
  const { centred, left, right } = stopsAround(el)
  const lines = linesOf(el)
  const fly = { duration: instant ? 0 : FLY_AWAY_DURATION, ease: 'out' }
  const timeline = gsap.timeline()

  if (centred) timeline.to(centred, { ...FLY_UP, ...fly }, 0)
  if (left.length > 0) timeline.to(left, { ...FLY_LEFT, ...fly }, 0)
  if (right.length > 0) timeline.to(right, { ...FLY_RIGHT, ...fly }, 0)

  timeline.to(lines, { opacity: 0, duration: instant ? 0 : LINE_FADE_DURATION, ease: 'out' }, 0)

  return timeline
}

export function roundPathEnter(
  el: HTMLElement,
  { instant = false, delay = 0, onStart }: RoundPathOptions = {}
): gsap.core.Timeline {
  const stops = el.querySelectorAll<HTMLElement>(STOP)
  const lines = linesOf(el)
  const timeline = gsap.timeline({ delay: instant ? 0 : delay })

  if (onStart) timeline.call(onStart, undefined, 0)

  timeline.to(
    stops,
    {
      ...AT_REST,
      duration: instant ? 0 : RETURN_DURATION,
      ease: 'out',
      clearProps: 'transform'
    },
    0
  )
  timeline.to(
    lines,
    {
      opacity: 1,
      duration: instant ? 0 : LINE_FADE_DURATION,
      ease: 'out',
      clearProps: 'opacity'
    },
    0
  )

  return timeline
}

function stopsAround(el: HTMLElement) {
  const found = el.querySelectorAll<HTMLElement>(STOP)
  const stops = Array.from(found)
  const centred = el.querySelector<HTMLElement>(`${STOP}${CENTRED}`)
  const index = centred ? stops.indexOf(centred) : stops.length

  return { centred, left: stops.slice(0, index), right: stops.slice(index + 1) }
}

function linesOf(el: HTMLElement): NodeListOf<HTMLElement> {
  return el.querySelectorAll<HTMLElement>(LINE)
}
