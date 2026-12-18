import type { Database } from '@/platform/database'
import { createTouchedHub } from './touched'
import { readUnsent, removeSent } from './unsent'
import { runWrite, type Change, type Write } from './write'

export { changeUpgrades } from './upgrades'
export { defineWrite, newChangeId } from './write'
export type { ApplyWrite, Change, Write, WriteResult } from './write'
export type { UnsentChange } from './unsent'
export type { TouchedListener } from './touched'

export function createChanges(db: Database) {
  const hub = createTouchedHub()

  async function run<Args>(write: Write<Args>, change: Change<Args>) {
    const result = await runWrite(db, write, change)

    hub.announce(result.tables)

    return result
  }

  return {
    run,
    readUnsent: (member_id: string) => readUnsent(db, member_id),
    removeSent: (change_ids: readonly string[]) => removeSent(db, change_ids),
    onTouched: hub.on
  }
}

export type Changes = ReturnType<typeof createChanges>
