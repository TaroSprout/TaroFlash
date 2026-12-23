type NullableKey<Row> = {
  [K in keyof Row]: null extends Row[K] ? K : never
}[keyof Row]

type WithoutNulls<Row> = Omit<Row, NullableKey<Row>> & {
  [K in NullableKey<Row>]?: NonNullable<Row[K]>
}

export function withoutNulls<Row extends object>(row: Row) {
  const entries = Object.entries(row).filter(([, value]) => value !== null)

  return Object.fromEntries(entries) as WithoutNulls<Row>
}
