export type Sighting = { el: Element; seen: boolean }

export type SightListener = (sighting: Sighting) => void

export type SightWatch = {
  observe: (el: Element) => void
  disconnect: () => void
}

export function observeSight(root: Element, onSight: SightListener): SightWatch {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) onSight({ el: entry.target, seen: entry.isIntersecting })
    },
    { root }
  )

  return {
    observe: (el) => observer.observe(el),
    disconnect: () => observer.disconnect()
  }
}

export function inSight(root: Element, el: Element): boolean {
  const bounds = root.getBoundingClientRect()
  const rect = el.getBoundingClientRect()
  const across = rect.right >= bounds.left && rect.left <= bounds.right
  const down = rect.bottom >= bounds.top && rect.top <= bounds.bottom

  return across && down
}

export type Clearance = { up: number; down: number; left: number; right: number }

export function clearanceFrom(clip: Element, el: HTMLElement): Clearance {
  const bounds = clip.getBoundingClientRect()
  const rect = el.getBoundingClientRect()
  const scale = el.offsetWidth > 0 ? rect.width / el.offsetWidth : 1

  return {
    up: (rect.bottom - bounds.top) / scale,
    down: (bounds.bottom - rect.top) / scale,
    left: (rect.right - bounds.left) / scale,
    right: (bounds.right - rect.left) / scale
  }
}
