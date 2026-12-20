import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { createIsolatedHook } from '@/utils/event-hook'

export type TouchedListener = (tables: readonly SQLiteTable[]) => void

export function createTouchedHub() {
  const hook = createIsolatedHook<readonly SQLiteTable[]>()

  function announce(tables: readonly SQLiteTable[]) {
    if (tables.length === 0) return

    void hook.emit(tables)
  }

  return { on: hook.on, announce }
}

export type TouchedHub = ReturnType<typeof createTouchedHub>
