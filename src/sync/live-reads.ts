import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Executor } from '@/platform/database'
import { settled } from '@/utils/event-hook'
import type { ChangeCapture } from './change-capture'
import type { Read, ReadCall } from './read'

export type ReadOutcome<Result> = { data: Result } | { error: unknown }

export type ReadListener<Result> = (outcome: ReadOutcome<Result>) => void

type TouchedTables = Pick<ChangeCapture, 'on'>

type Watched<Args extends unknown[], Result> = {
  read: Read<Args, Result>
  call: ReadCall<Args>
  listener: ReadListener<Result>
}

async function outcomeOf<Args extends unknown[], Result>(
  reader: Executor,
  { read, call }: Watched<Args, Result>
): Promise<ReadOutcome<Result>> {
  try {
    const data = await read.run(reader, call.member_id, ...call.args)
    return { data }
  } catch (error) {
    return { error }
  }
}

function subscribe<Args extends unknown[], Result>(
  reader: Executor,
  capture: TouchedTables,
  watched: Watched<Args, Result>
) {
  const tables = new Set<SQLiteTable>(watched.read.tables)
  let running = false
  let stale = false
  let open = true

  function affects(touched: readonly SQLiteTable[]) {
    return touched.some((table) => tables.has(table))
  }

  async function run() {
    let outcome: ReadOutcome<Result>
    running = true

    do {
      stale = false
      outcome = await outcomeOf(reader, watched)
    } while (stale && open)

    running = false

    if (open) watched.listener(outcome)
  }

  function refresh() {
    if (!running) return run()

    stale = true
  }

  function onTouched(touched: readonly SQLiteTable[]) {
    if (affects(touched)) return refresh()
  }

  const detach = capture.on(onTouched)
  void run().catch(settled)

  return () => {
    open = false
    detach()
  }
}

export function createLiveReads(reader: Executor, capture: TouchedTables) {
  function watch<Args extends unknown[], Result>(
    read: Read<Args, Result>,
    call: ReadCall<Args>,
    listener: ReadListener<Result>
  ) {
    return subscribe(reader, capture, { read, call, listener })
  }

  return { watch }
}
