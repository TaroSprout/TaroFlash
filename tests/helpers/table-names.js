import { getTableName } from 'drizzle-orm'

export function namesOf(tables) {
  return tables.map((table) => getTableName(table)).sort()
}
