import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Executor } from '@/platform/database'
import { settled } from '@/utils/event-hook'
import type { ChangeTransactions } from './change-transaction'
import type { Read, ReadCall } from './read'

export type ReadOutcome<Result> = { data: Result } | { error: unknown }

export type ReadListener<Result> = (outcome: ReadOutcome<Result>) => void

type TouchedTables = Pick<ChangeTransactions, 'on'>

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
  transactions: TouchedTables,
  watched: Watched<Args, Result>
) {
  const tables = new Set<SQLiteTable>(watched.read.tables)
  let latest = 0
  let open = true

  function affects(touched: readonly SQLiteTable[]) {
    return touched.some((table) => tables.has(table))
  }

  function deliver(ticket: number, outcome: ReadOutcome<Result>) {
    if (!open || ticket !== latest) return

    watched.listener(outcome)
  }

  async function rerun() {
    latest += 1
    const ticket = latest

    const outcome = await outcomeOf(reader, watched)
    deliver(ticket, outcome)
  }

  function onTouched(touched: readonly SQLiteTable[]) {
    if (affects(touched)) return rerun()
  }

  const detach = transactions.on(onTouched)
  void rerun().catch(settled)

  return () => {
    open = false
    detach()
  }
}

export function createLiveReads(reader: Executor, transactions: TouchedTables) {
  function watch<Args extends unknown[], Result>(
    read: Read<Args, Result>,
    call: ReadCall<Args>,
    listener: ReadListener<Result>
  ) {
    return subscribe(reader, transactions, { read, call, listener })
  }

  return { watch }
}
