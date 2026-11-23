export type EventHook = {
  on: (handler: () => void) => () => void
  emit: () => void
}

export function createEventHook(): EventHook {
  const handlers = new Set<() => void>()

  function on(handler: () => void): () => void {
    handlers.add(handler)

    return () => handlers.delete(handler)
  }

  function emit(): void {
    for (const handler of handlers) handler()
  }

  return { on, emit }
}
