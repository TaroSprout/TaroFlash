export const CARD_FLING_DURATION = 0.25
export const CARD_SNAP_BACK_DURATION = 0.15

export function flingCardAway(
  el: HTMLElement,
  direction: number,
  distance: number,
  onLanded: () => void
): void {
  el.style.transition = `transform ${CARD_FLING_DURATION}s ease-out`
  el.style.transform = `translateX(${direction * distance}px) rotate(${direction * 45}deg)`

  onTransitionSettled(el, onLanded)
}

export function snapCardBack(el: HTMLElement, onRested: () => void): void {
  el.style.transition = `transform ${CARD_SNAP_BACK_DURATION}s ease-out`
  el.style.transform = ''

  el.addEventListener('transitionend', onRested, { once: true })
}

function onTransitionSettled(el: HTMLElement, onSettled: () => void): void {
  const settle = (event: Event) => {
    if (event.target !== el || isStillMoving(el)) return

    el.removeEventListener('transitionend', settle)
    el.removeEventListener('transitioncancel', settle)
    onSettled()
  }

  el.addEventListener('transitionend', settle)
  el.addEventListener('transitioncancel', settle)
}

function isStillMoving(el: HTMLElement): boolean {
  const running = el.getAnimations?.() ?? []

  return running.some((animation) => animation.playState === 'running')
}
