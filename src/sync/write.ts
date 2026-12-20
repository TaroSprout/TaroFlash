import { eq, sql } from 'drizzle-orm'
import {
  driverError,
  typedQueries,
  type Database,
  type Executor,
  type TypedQueries
} from '@/platform/database'
import { NO_TABLE_CHANGES, type ChangeRecorder, type TableChanges } from './table-changes'
import { unsentChanges } from './tables/unsent-changes'

export type ApplyWrite<Args> = (tx: TypedQueries, args: Args, member_id: string) => Promise<void>

export type WriteContext = { tx: TypedQueries; member_id: string; now: Date }

export type BuildArgs<Input, Args> = (ctx: WriteContext, input: Input) => Args | Promise<Args>

export type Write<Input, Args, Response = void> = {
  name: string
  format: number
  build: BuildArgs<Input, Args>
  apply: ApplyWrite<Args>
  respond?: (args: Args) => Response
}

type ErasedWrite = {
  name: string
  format: number
  build: (ctx: WriteContext, input: never) => unknown
  apply: ApplyWrite<never>
  respond?: (args: never) => unknown
}

export type WriteSet = Record<string, ErasedWrite>

export type InputOf<W> = W extends { build: (ctx: WriteContext, input: infer Input) => unknown }
  ? Input
  : never

export type ResponseOf<W> = W extends { respond?: (args: never) => infer Response }
  ? Response
  : void

export type ReplayableWrite = Pick<Write<unknown, unknown>, 'name' | 'format' | 'apply'>

export type WriteCall<Input> = { member_id: string; input: Input }

export type WriteStore = { db: Database; recorder: ChangeRecorder }

export type AppliedWrite = {
  change_id: string
  changes: TableChanges
  logged: boolean
  response: unknown
}

type Change<Args> = { change_id: string; member_id: string; args: Args }

export function defineWrite<Input, Args, Response = void>(
  write: Write<Input, Args, Response>
): Write<Input, Args, Response> {
  return write
}

export function eraseWrite(write: ErasedWrite): Write<unknown, unknown, unknown> {
  return write as Write<unknown, unknown, unknown>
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

function appendUnsent<Input, Args, Response>(
  tx: Executor,
  write: Write<Input, Args, Response>,
  change: Change<Args>
) {
  const { change_id, member_id } = change
  const encoded = JSON.stringify(change.args)
  const args = sql`${encoded}`

  return typedQueries(tx)
    .insert(unsentChanges)
    .values({ change_id, member_id, write_name: write.name, format: write.format, args })
    .catch(driverError)
}

function buildApplyAndLog<Input, Args, Response>(
  recorder: ChangeRecorder,
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
) {
  return async (tx: Executor): Promise<AppliedWrite> => {
    const { member_id, input } = call
    const change_id = newChangeId()
    const seen = await alreadyLogged(tx, change_id)

    if (seen) return { change_id, changes: NO_TABLE_CHANGES, logged: false, response: undefined }

    const recorded = recorder.open(tx)
    const { queries } = recorded
    const now = new Date()

    const args = await write.build({ tx: queries, member_id, now }, input)

    await write.apply(queries, args, member_id)
    await appendUnsent(tx, write, { change_id, member_id, args })

    const response = write.respond?.(args)

    return { change_id, changes: recorded.changes(), logged: true, response }
  }
}

export function runWrite<Input, Args, Response>(
  store: WriteStore,
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
) {
  const run = buildApplyAndLog(store.recorder, write, call)

  return store.db.transaction(run)
}
