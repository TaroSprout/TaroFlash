export type FrameBatch<T> = {
  queue: (value: T) => void
  cancel: () => void
}

export function createFrameBatch<T>(apply: (value: T) => void): FrameBatch<T> {
  let frame_id: number | undefined
  let pending: { value: T } | undefined

  function flush() {
    frame_id = undefined
    if (pending) apply(pending.value)
    pending = undefined
  }

  function queue(value: T) {
    pending = { value }
    frame_id ??= requestAnimationFrame(flush)
  }

  function cancel() {
    if (frame_id !== undefined) cancelAnimationFrame(frame_id)
    frame_id = undefined
    pending = undefined
  }

  return { queue, cancel }
}
