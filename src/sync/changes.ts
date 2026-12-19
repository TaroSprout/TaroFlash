import type { Database } from '@/platform/database'
import { createIsolatedHook } from '@/utils/event-hook'
import { pullMember } from './pull'
import type { WriteRegistry } from './registry'
import { createTouchedHub } from './touched'
import { readUnsent, removeSent } from './unsent'
import { runWrite, type Change, type Write } from './write'

export function createChanges(db: Database) {
  const hub = createTouchedHub()
  const logged = createIsolatedHook<string>()
  const sent = createIsolatedHook()

  async function run<Args>(write: Write<Args>, change: Change<Args>) {
    const result = await runWrite(db, write, change)

    hub.announce(result.tables)

    if (result.logged) void logged.emit(change.member_id)

    return result
  }

  async function clearSent(change_ids: readonly string[]) {
    await removeSent(db, change_ids)

    if (change_ids.length > 0) void sent.emit()
  }

  return {
    run,
    readUnsent: (member_id: string, limit?: number) => readUnsent(db, member_id, limit),
    removeSent: clearSent,
    pull: (member_id: string, registry: WriteRegistry, still_current: () => boolean) =>
      pullMember(db, member_id, { registry, onPageApplied: hub.announce, still_current }),
    onTouched: hub.on,
    onLogged: logged.on,
    onSent: sent.on
  }
}

export type Changes = ReturnType<typeof createChanges>
