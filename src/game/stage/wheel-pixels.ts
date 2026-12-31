export type Scrolled = { x: number; y: number }

type Wheel = Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode'>

const PIXELS_PER_LINE = 40
const PIXELS_PER_PAGE = 800

export function pixelsScrolled({ deltaX, deltaY, deltaMode }: Wheel): Scrolled {
  const unit = pixelsPer(deltaMode)

  return { x: deltaX * unit, y: deltaY * unit }
}

function pixelsPer(mode: number): number {
  if (mode === WheelEvent.DOM_DELTA_LINE) return PIXELS_PER_LINE
  if (mode === WheelEvent.DOM_DELTA_PAGE) return PIXELS_PER_PAGE

  return 1
}
