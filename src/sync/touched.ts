import { createEventHook } from '@/utils/event-hook'

export type TouchedListener = (tables: readonly string[]) => void

export function createTouchedHub() {
  const hook = createEventHook<readonly string[]>()

  function on(listener: TouchedListener): () => void {
    return hook.on(async (tables) => listener(tables))
  }

  function announce(tables: readonly string[]) {
    if (tables.length === 0) return

    void hook.emit(tables)
  }

  return { on, announce }
}

export type TouchedHub = ReturnType<typeof createTouchedHub>
