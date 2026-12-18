import type { Database } from '@/platform/database'
import { createIsolatedHook } from '@/utils/event-hook'
import { createTouchedHub } from './touched'
import { readUnsent, removeSent } from './unsent'
import { runWrite, type Change, type Write } from './write'

export function createChanges(db: Database) {
  const hub = createTouchedHub()
  const logged = createIsolatedHook<string>()

  async function run<Args>(write: Write<Args>, change: Change<Args>) {
    const result = await runWrite(db, write, change)

    hub.announce(result.tables)

    if (result.logged) void logged.emit(change.member_id)

    return result
  }

  return {
    run,
    readUnsent: (member_id: string, limit?: number) => readUnsent(db, member_id, limit),
    removeSent: (change_ids: readonly string[]) => removeSent(db, change_ids),
    onTouched: hub.on,
    onLogged: logged.on
  }
}

export type Changes = ReturnType<typeof createChanges>
