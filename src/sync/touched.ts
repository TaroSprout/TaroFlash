import { createIsolatedHook } from '@/utils/event-hook'

export type TouchedListener = (tables: readonly string[]) => void

export function createTouchedHub() {
  const hook = createIsolatedHook<readonly string[]>()

  function announce(tables: readonly string[]) {
    if (tables.length === 0) return

    void hook.emit(tables)
  }

  return { on: hook.on, announce }
}

export type TouchedHub = ReturnType<typeof createTouchedHub>
