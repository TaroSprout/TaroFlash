export async function readPragma(database, name) {
  const [row] = await database.query(`PRAGMA ${name}`)
  return row[name]
}
