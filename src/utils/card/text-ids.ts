import { withTextDeckId, withTextId } from '@/utils/deck/text-ids'

export function withTextCardIds<Row extends { id: string; deck_id?: string }>(row: Row): Row {
  const with_id = withTextId(row)

  return withTextDeckId(with_id)
}
