import { getTableName } from 'drizzle-orm'

export function namesOf(tables) {
  return tables.map((table) => getTableName(table)).sort()
}

export function heardTables(capture) {
  const heard = []
  capture.on((tables) => heard.push(namesOf(tables)))
  return heard
}
