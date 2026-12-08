import { createDatabase } from '@/platform/database/database'

const { DatabaseSync } = process.getBuiltinModule('node:sqlite')

export function nodeConnection(path = ':memory:') {
  const db = new DatabaseSync(path)

  return {
    run: async (sql, params) => {
      db.prepare(sql).run(...params)
    },
    all: async (sql, params) => db.prepare(sql).all(...params),
    close: async () => db.close()
  }
}

export function openNodeDatabase(path) {
  return createDatabase(nodeConnection(path))
}
