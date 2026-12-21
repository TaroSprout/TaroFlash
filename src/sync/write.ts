import type { TypedQueries } from '@/platform/database'
import type { ChangeTransactions, ChangeTx } from './change-transaction'
import type { PendingLog } from './pending-log'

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

export type WriteStore = { transactions: ChangeTransactions; log: PendingLog }

export function defineWrite<Input, Args, Response = void>(
  write: Write<Input, Args, Response>
): Write<Input, Args, Response> {
  return write
}

export function eraseWrite(write: ErasedWrite): Write<unknown, unknown, unknown> {
  return write as Write<unknown, unknown, unknown>
}

function buildApplyAndLog<Input, Args, Response>(
  log: PendingLog,
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
) {
  return async (tx: ChangeTx): Promise<Response | undefined> => {
    const { member_id, input } = call
    const { queries } = tx
    const now = new Date()

    const args = await write.build({ tx: queries, member_id, now }, input)
    const apply = () => write.apply(queries, args, member_id)

    await log.record(tx, member_id, { write, args, apply })

    return write.respond?.(args)
  }
}

export function runWrite<Input, Args, Response>(
  store: WriteStore,
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
): Promise<Response | undefined> {
  const run = buildApplyAndLog(store.log, write, call)

  return store.transactions.change(run)
}
