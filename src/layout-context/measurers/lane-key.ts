export type LaneKeyOffset = { top: number; end: number }

export function measureLaneKeyOffset(host: Element, key: Element, gap: number): LaneKeyOffset {
  const host_rect = host.getBoundingClientRect()
  const key_rect = key.getBoundingClientRect()

  return { top: key_rect.top - host_rect.top, end: host_rect.right - (key_rect.left - gap) }
}
