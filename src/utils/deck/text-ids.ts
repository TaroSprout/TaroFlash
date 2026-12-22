export function withTextId<Row extends { id: string }>(row: Row): Row {
  return { ...row, id: String(row.id) }
}

export function withTextDeckId<Row extends { deck_id?: string }>(row: Row): Row {
  if (row.deck_id == null) return row

  return { ...row, deck_id: String(row.deck_id) }
}

export function textDeckIds(ids: readonly (string | number)[]): string[] {
  return ids.map(String)
}
