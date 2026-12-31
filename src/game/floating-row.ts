import type { CardSize } from './components/card-size'
import { fixtureBoxes } from './fixture-places'
import { overlaps } from './overlap'
import type { Arrangement, StageObject, TableSpace } from './stage'
import type { SceneCounts } from './use-game'

type FloatOptions = {
  space: TableSpace
  card: CardSize
  counts: SceneCounts | null
  is_selected: boolean
}

function floating(object: StageObject): StageObject {
  return { ...object, props: { ...object.props, is_floating: true }, is_floating: true }
}

export function floatRow(row: Arrangement, options: FloatOptions): Arrangement {
  const { space, card, counts, is_selected } = options

  if (!is_selected) return row

  const boxes = fixtureBoxes(space, counts)
  const is_crossing = row.some(({ placement }) =>
    boxes.some((box) => overlaps(placement, card, box))
  )

  return is_crossing ? row.map(floating) : row
}
