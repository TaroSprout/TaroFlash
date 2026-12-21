import { DrizzleQueryError } from 'drizzle-orm'
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import type { Executor, SqlValue } from './types'

export type TypedQueries = Omit<SqliteRemoteDatabase, 'transaction' | 'batch'>

type ProxyMethod = 'run' | 'all' | 'values' | 'get'

type Statement = { sql: string; params: SqlValue[]; method: ProxyMethod }

async function runStatement(executor: Executor, statement: Statement) {
  const { sql, params, method } = statement

  if (method === 'run') {
    await executor.exec(sql, params)

    return []
  }

  return executor.values(sql, params)
}

function proxyRows(rows: SqlValue[][], method: ProxyMethod) {
  return { rows: method === 'get' ? rows[0] : rows }
}

export function typedQueries(executor: Executor): TypedQueries {
  return drizzle(async (sql, params, method) => {
    const rows = await runStatement(executor, { sql, params, method })

    return proxyRows(rows, method)
  })
}

export function driverError(error: unknown): never {
  throw error instanceof DrizzleQueryError ? error.cause : error
}
