type LeaveTween = (el: Element, done: () => void) => void

export function pinnedLeave(el: Element, done: () => void, tween: LeaveTween, pin: boolean) {
  if (pin) el.setAttribute('data-dock-box', 'previous')

  tween(el, done)
}
