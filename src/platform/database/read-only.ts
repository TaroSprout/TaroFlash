import type { Executor, Row, SqlValue } from './types'

const READ_KEYWORDS = new Set(['select', 'with'])

const FIRST_WORD = /^\s*(\w+)/

function assertRead(sql: string) {
  const first = FIRST_WORD.exec(sql)?.[1]?.toLowerCase()

  if (first && READ_KEYWORDS.has(first)) return

  throw new Error(`read-only executor refused: ${sql}`)
}

export function readOnly(db: Executor): Executor {
  return {
    exec: async (sql) => {
      throw new Error(`read-only executor refused: ${sql}`)
    },
    async query<T extends Row = Row>(sql: string, params?: SqlValue[]) {
      assertRead(sql)

      return db.query<T>(sql, params)
    },
    values: async (sql, params) => {
      assertRead(sql)

      return db.values(sql, params)
    }
  }
}
