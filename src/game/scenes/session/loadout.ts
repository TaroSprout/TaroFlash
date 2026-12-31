import { MEDIUM_CARD } from '@/game/components/card-size'
import MinorArcanaCard from '@/game/components/minor-arcana-card/index.vue'
import type { Session } from '@/game/session/machine'
import { centreSpot, type Placement, type StageObject, type TableSpace } from '@/game/stage'
import { HAND_RISE } from './hand-spots'

type Row = { first: number; spacing: number }

type LoadoutOptions = { is_hand_open: boolean }

const SPACING = 154
const EDGE_GAP = 6
const HAND_ICON_LANE = 90
const MIDDLE_FROM_FOOT = 28

const SLOT_POSES = [
  { tilt: -2, lift: 0 },
  { tilt: 1.4, lift: 2 },
  { tilt: -0.9, lift: 0 }
]

export function loadoutCards(
  { phase, round }: Session,
  space: TableSpace,
  { is_hand_open }: LoadoutOptions
): StageObject[] {
  const { loadout } = round

  if (!loadout.length) return []

  const row = rowOf(loadout.length, space)
  const is_tucked = phase === 'dealt' || phase === 'studying'
  const rise = is_hand_open ? HAND_RISE : 0

  return loadout.map(({ id, key }, slot) => ({
    id: `power-up-${id}`,
    component: MinorArcanaCard,
    props: { power_up: key },
    placement: placementIn(row, slot, { height: space.height - rise, is_tucked })
  }))
}

function rowOf(count: number, space: TableSpace): Row {
  const limit = rightLimitOf(space)
  const gaps = count - 1
  const spacing = Math.min(SPACING, (limit - EDGE_GAP - MEDIUM_CARD.width) / gaps)
  const half = (spacing * gaps + MEDIUM_CARD.width) / 2
  const { x } = centreSpot(space, { has_loadout: true })
  const centre = Math.min(x, limit - half)

  return { first: centre - (spacing * gaps) / 2, spacing }
}

function rightLimitOf({ width, sidebar }: TableSpace): number {
  return sidebar > 0 ? width - sidebar - EDGE_GAP : width - HAND_ICON_LANE
}

function placementIn(
  { first, spacing }: Row,
  slot: number,
  { height, is_tucked }: { height: number; is_tucked: boolean }
): Placement {
  const { tilt, lift } = SLOT_POSES[slot % SLOT_POSES.length]
  const y = is_tucked ? height - MIDDLE_FROM_FOOT - lift : height + MEDIUM_CARD.height

  return { x: first + spacing * slot, y, tilt, scale: 1, depth: slot + 1 }
}
