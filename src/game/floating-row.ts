import type { CardSize } from './components/card-size'
import { fixturesBox } from './fixture-places'
import { overlaps } from './overlap'
import type { Arrangement, StageObject, TableSpace } from './stage'

type FloatOptions = { space: TableSpace; card: CardSize; is_selected: boolean }

function floating(object: StageObject): StageObject {
  return { ...object, props: { ...object.props, is_floating: true }, is_floating: true }
}

export function floatRow(row: Arrangement, options: FloatOptions): Arrangement {
  const { space, card, is_selected } = options

  if (!is_selected) return row

  const box = fixturesBox(space)
  const is_crossing = row.some(({ placement }) => overlaps(placement, card, box))

  return is_crossing ? row.map(floating) : row
}
