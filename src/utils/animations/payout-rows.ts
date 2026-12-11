import { gsap } from 'gsap'

const ROW_STAGGER = 0.15
const ROW_TRAVEL = 16
const ROW_DURATION = 0.35

export function hideRows(els: HTMLElement[]) {
  gsap.set(els, { opacity: 0, y: ROW_TRAVEL })
}

export function restRows(els: HTMLElement[]) {
  gsap.set(els, { clearProps: 'transform,opacity' })
}

export function dealRows(els: HTMLElement[], onArrive: (index: number) => void) {
  const timeline = gsap.timeline()

  els.forEach((el, index) => {
    const arrive_at = index * ROW_STAGGER
    const to = { y: 0, opacity: 1, duration: ROW_DURATION, ease: 'spring' }

    timeline.to(el, to, arrive_at)
    timeline.call(onArrive, [index], arrive_at)
  })

  timeline.set(els, { clearProps: 'transform,opacity' })

  return timeline
}
