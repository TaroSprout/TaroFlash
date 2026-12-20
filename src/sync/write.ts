import { eq, sql } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { driverError, typedQueries, type Database, type Executor } from '@/platform/database'
import { NO_TABLE_CHANGES, type TableChanges } from './table-changes'
import { unsentChanges } from './tables/unsent-changes'

export type ApplyWrite<Args> = (
  tx: Executor,
  args: Args,
  member_id: string
) => Promise<TableChanges>

export type WriteContext = { tx: Executor; member_id: string; now: Date }

export type BuildArgs<Input, Args> = (ctx: WriteContext, input: Input) => Args | Promise<Args>

export type Write<Input, Args> = {
  name: string
  format: number
  build: BuildArgs<Input, Args>
  apply: ApplyWrite<Args>
}

type ErasedWrite = {
  name: string
  format: number
  build: (ctx: WriteContext, input: never) => unknown
  apply: ApplyWrite<never>
}

export type WriteSet = Record<string, ErasedWrite>

export type InputOf<W> = W extends { build: (ctx: WriteContext, input: infer Input) => unknown }
  ? Input
  : never

export type ReplayableWrite = Pick<Write<unknown, unknown>, 'name' | 'format' | 'apply'>

export type WriteCall<Input> = { member_id: string; input: Input }

export type WriteResult = { change_id: string; tables: readonly SQLiteTable[]; logged: boolean }

export type AppliedWrite = { change_id: string; changes: TableChanges; logged: boolean }

type Change<Args> = { change_id: string; member_id: string; args: Args }

export function defineWrite<Input, Args>(write: Write<Input, Args>): Write<Input, Args> {
  return write
}

export function eraseWrite(write: ErasedWrite): Write<unknown, unknown> {
  return write as Write<unknown, unknown>
}

function newChangeId(): string {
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

function appendUnsent<Input, Args>(tx: Executor, write: Write<Input, Args>, change: Change<Args>) {
  const { change_id, member_id } = change
  const encoded = JSON.stringify(change.args)
  const args = sql`${encoded}`

  return typedQueries(tx)
    .insert(unsentChanges)
    .values({ change_id, member_id, write_name: write.name, format: write.format, args })
    .catch(driverError)
}

function buildApplyAndLog<Input, Args>(write: Write<Input, Args>, call: WriteCall<Input>) {
  return async (tx: Executor): Promise<AppliedWrite> => {
    const { member_id, input } = call
    const change_id = newChangeId()
    const seen = await alreadyLogged(tx, change_id)

    if (seen) return { change_id, changes: NO_TABLE_CHANGES, logged: false }

    const now = new Date()
    const args = await write.build({ tx, member_id, now }, input)
    const changes = await write.apply(tx, args, member_id)

    await appendUnsent(tx, write, { change_id, member_id, args })

    return { change_id, changes, logged: true }
  }
}

export function runWrite<Input, Args>(
  db: Database,
  write: Write<Input, Args>,
  call: WriteCall<Input>
) {
  const run = buildApplyAndLog(write, call)

  return db.transaction(run)
}
