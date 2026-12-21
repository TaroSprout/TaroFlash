import { getTableName } from 'drizzle-orm'

export function namesOf(tables) {
  return tables.map((table) => getTableName(table)).sort()
}

export function heardTables(transactions) {
  const heard = []
  transactions.on((tables) => heard.push(namesOf(tables)))
  return heard
}
