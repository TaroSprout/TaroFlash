import { eq, sql } from 'drizzle-orm'
import { driverError, typedQueries, type Database, type Executor } from '@/platform/database'
import { unsentChanges } from './tables/unsent-changes'

export type ApplyWrite<Args> = (
  tx: Executor,
  args: Args,
  member_id: string
) => Promise<readonly string[]>

export type Write<Args> = { name: string; format: number; apply: ApplyWrite<Args> }

export type Change<Args> = { change_id: string; member_id: string; args: Args }

export type WriteResult = { change_id: string; tables: readonly string[]; logged: boolean }

export function defineWrite<Args>(
  name: string,
  format: number,
  apply: ApplyWrite<Args>
): Write<Args> {
  return { name, format, apply }
}

export function newChangeId(): string {
  return crypto.randomUUID()
}

async function alreadyLogged(tx: Executor, change_id: string) {
  const same_change = eq(unsentChanges.change_id, change_id)

  const rows = await typedQueries(tx)
    .select({ found: unsentChanges.position })
    .from(unsentChanges)
    .where(same_change)
    .catch(driverError)

  return rows.length > 0
}

function appendUnsent<Args>(tx: Executor, write: Write<Args>, change: Change<Args>) {
  const { change_id, member_id } = change
  const encoded = JSON.stringify(change.args)
  const args = sql`${encoded}`

  return typedQueries(tx)
    .insert(unsentChanges)
    .values({ change_id, member_id, write_name: write.name, format: write.format, args })
    .catch(driverError)
}

function applyAndLog<Args>(write: Write<Args>, change: Change<Args>) {
  return async (tx: Executor): Promise<WriteResult> => {
    const seen = await alreadyLogged(tx, change.change_id)

    if (seen) return { change_id: change.change_id, tables: [], logged: false }

    const touched = await write.apply(tx, change.args, change.member_id)

    await appendUnsent(tx, write, change)

    return { change_id: change.change_id, tables: [...new Set(touched)], logged: true }
  }
}

export function runWrite<Args>(db: Database, write: Write<Args>, change: Change<Args>) {
  const run = applyAndLog(write, change)

  return db.transaction(run)
}
