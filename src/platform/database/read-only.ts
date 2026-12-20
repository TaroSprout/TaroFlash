import type { Executor, Row, SqlValue } from './types'

const READ_KEYWORDS = new Set(['select', 'with'])

const FIRST_WORD = /^\s*(\w+)/

const QUOTED_OR_COMMENT =
  /'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\[[^\]]*\]|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g

const SECOND_STATEMENT = /;\s*\S/

const MUTATION = /\b(?:insert|update|delete)\b|\breplace\s+into\b/i

function codeOf(sql: string) {
  return sql.replace(QUOTED_OR_COMMENT, ' ')
}

export function isSingleStatement(sql: string): boolean {
  const code = codeOf(sql)

  return !SECOND_STATEMENT.test(code)
}

export function isRead(sql: string): boolean {
  const code = codeOf(sql)
  const first = FIRST_WORD.exec(code)?.[1]?.toLowerCase()

  if (!first || !READ_KEYWORDS.has(first)) return false

  return isSingleStatement(sql) && !MUTATION.test(code)
}

export function assertRead(sql: string, refusal = 'read-only executor refused') {
  if (isRead(sql)) return

  throw new Error(`${refusal}: ${sql}`)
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
