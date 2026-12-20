import { DrizzleQueryError } from 'drizzle-orm'
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import { isRead } from './read-only'
import type { Executor, SqlValue } from './types'

export type TypedQueries = Omit<SqliteRemoteDatabase, 'transaction' | 'batch'>

export type StatementWrite = {
  verb: 'insert' | 'update' | 'delete'
  table: string
  touched: number
}

type ProxyMethod = 'run' | 'all' | 'values' | 'get'

type WriteTarget = Pick<StatementWrite, 'verb' | 'table'>

type Statement = { sql: string; params: SqlValue[]; method: ProxyMethod }

const WRITE_TARGET =
  /^\s*(insert(?:\s+or\s+\w+)?\s+into|replace\s+into|update(?:\s+or\s+\w+)?|delete\s+from)\s+("(?:[^"]|"")+"|\w+)/i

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

function unquote(identifier: string) {
  if (!identifier.startsWith('"')) return identifier

  return identifier.slice(1, -1).replaceAll('""', '"')
}

function verbOf(keyword: string): StatementWrite['verb'] {
  const first = keyword.toLowerCase().split(/\s+/)[0]

  if (first === 'replace') return 'insert'

  return first as StatementWrite['verb']
}

function writeTarget(sql: string): WriteTarget | null {
  const match = WRITE_TARGET.exec(sql)

  if (!match) return null

  return { verb: verbOf(match[1]), table: unquote(match[2]) }
}

async function touchedCount(executor: Executor, rows: SqlValue[][], method: ProxyMethod) {
  if (method !== 'run') return rows.length

  const [[count]] = await executor.values('select changes()')

  return Number(count)
}

function assertAttributable(sql: string) {
  if (isRead(sql)) return

  throw new Error(`recorded queries refused a statement they cannot attribute: ${sql}`)
}

export function recordedQueries(
  executor: Executor,
  observe: (write: StatementWrite) => void
): TypedQueries {
  return drizzle(async (sql, params, method) => {
    const target = writeTarget(sql)

    if (!target) assertAttributable(sql)

    const rows = await runStatement(executor, { sql, params, method })

    if (target) {
      const touched = await touchedCount(executor, rows, method)

      observe({ ...target, touched })
    }

    return proxyRows(rows, method)
  })
}

export function driverError(error: unknown): never {
  throw error instanceof DrizzleQueryError ? error.cause : error
}
