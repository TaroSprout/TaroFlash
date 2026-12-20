import type { Database, Executor, TypedQueries } from '@/platform/database'
import type { PendingLog } from './pending-log'
import type { ChangeRecorder, TableChanges } from './table-changes'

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

export type WriteStore = { db: Database; recorder: ChangeRecorder; log: PendingLog }

export type AppliedWrite = {
  change_id: string
  changes: TableChanges
  response: unknown
}

export function defineWrite<Input, Args, Response = void>(
  write: Write<Input, Args, Response>
): Write<Input, Args, Response> {
  return write
}

export function eraseWrite(write: ErasedWrite): Write<unknown, unknown, unknown> {
  return write as Write<unknown, unknown, unknown>
}

function buildApplyAndLog<Input, Args, Response>(
  store: WriteStore,
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
) {
  const { recorder, log } = store

  return async (tx: Executor): Promise<AppliedWrite> => {
    const { member_id, input } = call
    const recorded = recorder.open(tx)
    const { queries } = recorded
    const now = new Date()

    const args = await write.build({ tx: queries, member_id, now }, input)
    const apply = () => write.apply(queries, args, member_id)
    const change_id = await log.record(tx, member_id, { write, args, apply })

    const response = write.respond?.(args)

    return { change_id, changes: recorded.changes(), response }
  }
}

export function runWrite<Input, Args, Response>(
  store: WriteStore,
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
) {
  const run = buildApplyAndLog(store, write, call)

  return store.db.transaction(run)
}
