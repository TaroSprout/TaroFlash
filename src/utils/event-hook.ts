export type EventHandler<Payload = void> = (payload: Payload) => unknown

export type EventHook<Payload = void> = {
  on: (handler: EventHandler<Payload>) => () => void
  emit: (payload: Payload) => Promise<void>
}

export function settled(): void {}

export function createEventHook<Payload = void>(): EventHook<Payload> {
  const handlers = new Set<EventHandler<Payload>>()

  function on(handler: EventHandler<Payload>): () => void {
    handlers.add(handler)

    return () => handlers.delete(handler)
  }

  function emit(payload: Payload): Promise<void> {
    const results: unknown[] = []

    for (const handler of handlers) {
      const result = handler(payload)
      results.push(result)
    }

    return Promise.allSettled(results).then(settled)
  }

  return { on, emit }
}

export function createIsolatedHook<Payload = void>(): EventHook<Payload> {
  const hook = createEventHook<Payload>()

  function on(handler: EventHandler<Payload>): () => void {
    return hook.on(async (payload) => handler(payload))
  }

  return { on, emit: hook.emit }
}
