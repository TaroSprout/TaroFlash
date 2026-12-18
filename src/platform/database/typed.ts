import { DrizzleQueryError } from 'drizzle-orm'
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import type { Executor } from './types'

export type TypedQueries = Omit<SqliteRemoteDatabase, 'transaction' | 'batch'>

export function typedQueries(executor: Executor): TypedQueries {
  return drizzle(async (sql, params, method) => {
    if (method === 'run') {
      await executor.exec(sql, params)

      return { rows: [] }
    }

    const rows = await executor.values(sql, params)

    return { rows: method === 'get' ? rows[0] : rows }
  })
}

export function driverError(error: unknown): never {
  throw error instanceof DrizzleQueryError ? error.cause : error
}
