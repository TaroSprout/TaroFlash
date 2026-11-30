export type SurfacePoint = { x: number; y: number }

export function localPoint(el: Element, event: { clientX: number; clientY: number }): SurfacePoint {
  const rect = el.getBoundingClientRect()

  if (rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 }

  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height
  }
}
