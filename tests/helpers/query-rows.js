export async function firstRow(db, sql, params = []) {
  return (await db.query(sql, params))[0]
}

export async function columnValues(db, sql, params = []) {
  return (await db.values(sql, params)).map(([value]) => value)
}

export function tableNames(db) {
  return columnValues(db, "select name from sqlite_master where type = 'table'")
}
