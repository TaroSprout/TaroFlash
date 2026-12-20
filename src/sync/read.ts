import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { Executor } from '@/platform/database'

export type Read<Args extends unknown[], Result> = {
  tables: readonly SQLiteTable[]
  run: (db: Executor, member_id: string, ...args: Args) => Promise<Result>
}

export type ReadCall<Args extends unknown[]> = { member_id: string; args: Args }

export function defineRead<Args extends unknown[], Result>(read: Read<Args, Result>) {
  return read
}
