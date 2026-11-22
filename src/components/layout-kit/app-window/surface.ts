export type WindowHeaderBorder = 'wave' | 'cloud' | 'none'

export const WINDOW_HEADER_BORDER_CLASS: Record<WindowHeaderBorder, string> = {
  wave: 'wave-bottom-[50px]',
  cloud: 'cloud-bottom-[50px]',
  none: ''
}

/** Paints back the strip the header's shaped-border mask cuts away, so a lowered overlay occludes along the shaped edge. `cloud` has no fill utility yet — clips on a straight line until one's added. */
export const WINDOW_HEADER_FILL_CLASS: Record<WindowHeaderBorder, string> = {
  wave: 'wave-bottom-fill-[50px]',
  cloud: '',
  none: ''
}

/** How far a scrolling body reaches up behind the header, matching the depth the border classes above carve. Only a border with a fill strip can occlude, so the others stay flat. */
export const WINDOW_HEADER_DEPTH: Record<WindowHeaderBorder, string> = {
  wave: '50px',
  cloud: '0px',
  none: '0px'
}

type WindowCorners = {
  top_left?: boolean
  top_right?: boolean
  bottom_left?: boolean
  bottom_right?: boolean
}

export function windowCornerClass({
  top_left,
  top_right,
  bottom_left,
  bottom_right
}: WindowCorners) {
  return [
    top_left && 'rounded-tl-8',
    top_right && 'rounded-tr-8',
    bottom_left && 'rounded-bl-8 overlay-downgrade:rounded-bl-none',
    bottom_right && 'rounded-br-8 overlay-downgrade:rounded-br-none'
  ]
}
