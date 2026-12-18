import type { Database, Executor } from '@/platform/database'

export type ApplyWrite<Args> = (tx: Executor, args: Args) => Promise<readonly string[]>

export type Write<Args> = { name: string; format: number; apply: ApplyWrite<Args> }

export type Change<Args> = { change_id: string; member_id: string; args: Args }

export type WriteResult = { change_id: string; tables: readonly string[] }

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
  const rows = await tx.query('select 1 from unsent_changes where change_id = ?', [change_id])

  return rows.length > 0
}

function appendUnsent<Args>(tx: Executor, write: Write<Args>, change: Change<Args>) {
  const args = JSON.stringify(change.args)

  return tx.exec(
    'insert into unsent_changes (change_id, member_id, write_name, format, args) values (?, ?, ?, ?, ?)',
    [change.change_id, change.member_id, write.name, write.format, args]
  )
}

function applyAndLog<Args>(write: Write<Args>, change: Change<Args>) {
  return async (tx: Executor): Promise<WriteResult> => {
    const logged = await alreadyLogged(tx, change.change_id)

    if (logged) return { change_id: change.change_id, tables: [] }

    const touched = await write.apply(tx, change.args)

    await appendUnsent(tx, write, change)

    return { change_id: change.change_id, tables: [...new Set(touched)] }
  }
}

export function runWrite<Args>(db: Database, write: Write<Args>, change: Change<Args>) {
  const run = applyAndLog(write, change)

  return db.transaction(run)
}
