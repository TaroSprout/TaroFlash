import { overlaps, type Box } from './overlap'
import type { Arrangement, StageObject } from './stage'

function isCrossing({ placement, spread_card }: StageObject, boxes: readonly Box[]): boolean {
  if (!placement || !spread_card) return false

  return boxes.some((box) => overlaps(placement, spread_card, box))
}

function floatSpread(object: StageObject): StageObject {
  if (!object.spread_card) return object

  return { ...object, props: { ...object.props, is_floating: true }, is_floating: true }
}

export function floatRow(arrangement: Arrangement, boxes: readonly Box[]): Arrangement {
  const is_crossing = arrangement.some((object) => isCrossing(object, boxes))

  return is_crossing ? arrangement.map(floatSpread) : arrangement
}
