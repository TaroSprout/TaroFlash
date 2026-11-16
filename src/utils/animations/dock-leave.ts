type LeaveTween = (el: Element, done: () => void) => void

const OUTGOING_VARS = [
  '--dock-prev-box-top',
  '--dock-prev-box-bottom',
  '--dock-prev-box-start',
  '--dock-prev-box-end',
  '--dock-prev-axis',
  '--dock-prev-lane-width',
  '--dock-prev-safe-bottom',
  '--bottom-dock-prev-height'
]

function holdOutgoingBox(el: HTMLElement) {
  const computed = getComputedStyle(el)

  for (const name of OUTGOING_VARS) {
    const value = computed.getPropertyValue(name)
    el.style.setProperty(name, value)
  }

  el.setAttribute('data-dock-box', 'previous')
}

export function pinnedLeave(el: Element, done: () => void, tween: LeaveTween, pin: boolean) {
  if (pin) holdOutgoingBox(el as HTMLElement)

  tween(el, done)
}
