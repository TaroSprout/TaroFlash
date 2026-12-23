import { typedQueries, type Executor, type TypedQueries } from '@/platform/database'
import type { ChangeCapture } from './change-capture'
import type { MemberLog } from './member-log'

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

export type ReplayableWrite<Args = unknown> = Pick<
  Write<unknown, Args>,
  'name' | 'format' | 'apply'
>

export type WriteCall<Input> = { member_id: string; input: Input }

export type WriteListCall<Input> = { member_id: string; inputs: readonly Input[] }

export type WriteStore = { capture: Pick<ChangeCapture, 'change'>; log: Pick<MemberLog, 'record'> }

export function defineWrite<Input, Args, Response = void>(
  write: Write<Input, Args, Response>
): Write<Input, Args, Response> {
  return write
}

export function eraseWrite(write: ErasedWrite): Write<unknown, unknown, unknown> {
  return write as Write<unknown, unknown, unknown>
}

function buildAndRecord<Input, Args, Response>(
  log: WriteStore['log'],
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
) {
  return async (tx: Executor): Promise<Response | undefined> => {
    const { member_id, input } = call
    const now = new Date()
    const queries = typedQueries(tx)

    const args = await write.build({ tx: queries, member_id, now }, input)

    await log.record(tx, member_id, { write, args })

    return write.respond?.(args)
  }
}

export function runWrite<Input, Args, Response>(
  store: WriteStore,
  write: Write<Input, Args, Response>,
  call: WriteCall<Input>
): Promise<Response | undefined> {
  const run = buildAndRecord(store.log, write, call)

  return store.capture.change(run)
}

function recordEach<Input, Args, Response>(
  log: WriteStore['log'],
  write: Write<Input, Args, Response>,
  call: WriteListCall<Input>
) {
  return async (tx: Executor): Promise<(Response | undefined)[]> => {
    const { member_id, inputs } = call
    const responses: (Response | undefined)[] = []

    for (const input of inputs) {
      const run = buildAndRecord(log, write, { member_id, input })
      const response = await run(tx)

      responses.push(response)
    }

    return responses
  }
}

export function runWriteList<Input, Args, Response>(
  store: WriteStore,
  write: Write<Input, Args, Response>,
  call: WriteListCall<Input>
): Promise<(Response | undefined)[]> {
  const run = recordEach(store.log, write, call)

  return store.capture.change(run)
}
