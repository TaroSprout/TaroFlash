import { getTableName } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { onScopeDispose, shallowRef } from 'vue'
import { useDeviceDatabase } from '@/composables/device-database'
import type { Executor } from '@/platform/database'
import { useMemberStore } from '@/stores/member'
import type { Changes, DeviceDatabaseStatus } from '@/sync'
import logger from '@/utils/logger'

type Read<Args extends unknown[], Result> = {
  tables: readonly SQLiteTable[]
  run: (db: Executor, member_id: string, ...args: Args) => Promise<Result>
}

type BlockedStatus = Exclude<DeviceDatabaseStatus, 'opening' | 'ready'>

type Source = { executor: Executor; changes: Changes; member_id: string }

export type LiveReadError = { reason: BlockedStatus } | { reason: 'query'; cause: unknown }

export function defineRead<Args extends unknown[], Result>(read: Read<Args, Result>) {
  return read
}

function tableNames(tables: readonly SQLiteTable[]) {
  const names = tables.map((table) => getTableName(table))

  return new Set(names)
}

function useLiveRead<Args extends unknown[], Result>(read: Read<Args, Result>, args: Args) {
  const { settled, db, changes } = useDeviceDatabase()
  const member = useMemberStore()
  const member_id = member.id
  const tables = tableNames(read.tables)

  const data = shallowRef<Result>()
  const error = shallowRef<LiveReadError | null>(null)
  const loading = shallowRef(true)
  let latest = 0
  let disposed = false
  let unsubscribe: (() => void) | undefined

  onScopeDispose(() => {
    disposed = true
    unsubscribe?.()
  })

  function settle(ticket: number, apply: () => void) {
    if (ticket !== latest) return

    apply()
    loading.value = false
  }

  function show(result: Result) {
    data.value = result
    error.value = null
  }

  function fail(cause: unknown) {
    error.value = { reason: 'query', cause }
    logger.error('Live read failed', cause)
  }

  async function refresh(executor: Executor, owner_id: string) {
    latest += 1
    const ticket = latest

    try {
      const result = await read.run(executor, owner_id, ...args)
      settle(ticket, () => show(result))
    } catch (cause) {
      settle(ticket, () => fail(cause))
    }
  }

  function follow({ executor, changes: source, member_id: owner_id }: Source) {
    const onTouched = (touched: readonly string[]) => {
      if (touched.some((name) => tables.has(name))) void refresh(executor, owner_id)
    }

    unsubscribe = source.onTouched(onTouched)
    void refresh(executor, owner_id)
  }

  function halt(status: DeviceDatabaseStatus) {
    if (disposed) return

    loading.value = false

    if (status === 'opening' || status === 'ready') return

    error.value = { reason: status }
  }

  function open(status: DeviceDatabaseStatus) {
    const executor = db.value
    const source = changes.value

    if (disposed || status !== 'ready' || !executor || !source || !member_id) return halt(status)

    follow({ executor, changes: source, member_id })
  }

  void settled.then(open)

  return { data, loading, error }
}

export function live<Args extends unknown[], Result>(read: Read<Args, Result>) {
  return (...args: Args) => useLiveRead(read, args)
}
