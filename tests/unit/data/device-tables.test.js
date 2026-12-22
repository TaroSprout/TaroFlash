import { describe, test, expect } from 'vite-plus/test'
import { getTableName, is } from 'drizzle-orm'
import { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { deviceTables } from '@/data/device-tables'

const TABLE_MODULES = import.meta.glob('@/data/tables/*.ts', { eager: true })

function declaredTables() {
  const exported = Object.values(TABLE_MODULES).flatMap((module) => Object.values(module))

  return exported.filter((value) => is(value, SQLiteTable))
}

describe('deviceTables', () => {
  test('holds every table declared under the data folder', () => {
    const declared = declaredTables()
    const missing = declared.filter((table) => !deviceTables.includes(table)).map(getTableName)

    expect(declared.length).toBeGreaterThan(0)
    expect(missing).toEqual([])
  })
})
