import { computed, type Ref } from 'vue'
import { MEDIUM_CARD } from '@/game/components/card-size'
import MinorArcanaCard from '@/game/components/minor-arcana-card/index.vue'
import type { Session } from '@/game/session/machine'
import type { SlottedPowerUp } from '@/game/session/round'
import { centreSpot, type Arrangement, type StageObject, type TableSpace } from '@/game/stage'
import { HAND_RISE, type Look } from './hand-spots'
import type { HandTrack } from './hand-track'

type LoadoutRow = { first: number; spacing: number }

type LoadoutTable = {
  session: Readonly<Ref<Session>>
  space: Readonly<Ref<TableSpace | null>>
  hand: HandTrack
}

const SPACING = 154
const EDGE_GAP = 6
const HAND_ICON_LANE = 90
const MIDDLE_FROM_FOOT = 28

const SLOT_POSES = [
  { tilt: -2, lift: 0 },
  { tilt: 1.4, lift: 2 },
  { tilt: -0.9, lift: 0 }
]

export function useLoadout({ session, space, hand }: LoadoutTable) {
  const count = computed(() => session.value.round.loadout.length)
  const looks = computed(() => (space.value ? slotLooks(count.value, space.value) : []))
  const rides = computed(() => looks.value.map((look) => hand.rideOf(look)))

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    const { height } = space.value

    return session.value.round.loadout.map((power_up, slot) => slottedCard(power_up, slot, height))
  })

  function slottedCard({ id, key }: SlottedPowerUp, slot: number, height: number): StageObject {
    const { phase } = session.value
    const depth = slot + 1
    const card = { id: `power-up-${id}`, component: MinorArcanaCard, props: { power_up: key } }

    if (phase === 'dealt' || phase === 'studying') {
      return { ...card, ride: rides.value[slot], depth }
    }

    const tucked = looks.value[slot]({ x: 0, y: 0 })

    return { ...card, placement: { ...tucked, y: height + MEDIUM_CARD.height, depth } }
  }

  return { arrangement }
}

function slotLooks(count: number, space: TableSpace): Look[] {
  const { first, spacing } = rowOf(count, space)

  return Array.from({ length: count }, (_, slot) => {
    const { tilt, lift } = SLOT_POSES[slot % SLOT_POSES.length]
    const x = first + spacing * slot
    const tucked_y = space.height - MIDDLE_FROM_FOOT - lift

    return ({ y }) => ({ x, y: tucked_y - HAND_RISE * y, tilt, scale: 1 })
  })
}

function rowOf(count: number, space: TableSpace): LoadoutRow {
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
