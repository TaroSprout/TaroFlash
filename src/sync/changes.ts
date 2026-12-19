import type { Database } from '@/platform/database'
import { createIsolatedHook } from '@/utils/event-hook'
import { pullMember } from './pull'
import { createWriteRegistry } from './registry'
import { createTouchedHub } from './touched'
import { readUnsent, removeSent } from './unsent'
import { runWrite, type Change, type Write } from './write'

export function createChanges(db: Database, writes: readonly Write<unknown>[]) {
  const registry = createWriteRegistry()
  const hub = createTouchedHub()
  const logged = createIsolatedHook<string>()
  const sent = createIsolatedHook()

  registry.register(writes)

  function assertRegistered<Args>(write: Write<Args>) {
    const lookup = registry.find(write.name, write.format)

    if (lookup.status !== 'found' || lookup.write !== write) {
      throw new Error(`write ${write.name} is not registered`)
    }
  }

  async function run<Args>(write: Write<Args>, change: Change<Args>) {
    assertRegistered(write)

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
    pull: (member_id: string, still_current: () => boolean) =>
      pullMember(db, member_id, { registry, onPageApplied: hub.announce, still_current }),
    onTouched: hub.on,
    onLogged: logged.on,
    onSent: sent.on
  }
}

export type Changes = ReturnType<typeof createChanges>
