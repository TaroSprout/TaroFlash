import { gsap } from 'gsap'

type DockPin = {
  box_top: number
  box_bottom: number
  box_start: number
  box_end: number
  axis: number
}

export function pinDockBox(el: Element, pin: DockPin) {
  gsap.set(el, {
    '--dock-box-top': `${pin.box_top}px`,
    '--dock-box-bottom': `${pin.box_bottom}px`,
    '--dock-box-start': `${pin.box_start}px`,
    '--dock-box-end': `${pin.box_end}px`,
    '--dock-axis': `${pin.axis}px`
  })
}

export function cancelDockLeave(el: Element) {
  gsap.killTweensOf(el)
}
