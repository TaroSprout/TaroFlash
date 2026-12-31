import { computed, shallowRef } from 'vue'
import { LARGE_CARD } from '@/game/components/card-size'
import MoonCard from '@/game/components/moon-card/index.vue'
import { floatRow } from '@/game/floating-row'
import {
  centreSpot,
  useTableSpace,
  type Arrangement,
  type RestingObject,
  type TableSpace
} from '@/game/stage'
import type { Scene, SceneCounts } from '@/game/use-game'
import type { MoonKey } from '@shared/moons'
import { SAMPLE_BEADS, sampleRun } from './sample-run'

const MOONS: readonly MoonKey[] = ['new_moon', 'full_moon', 'eclipse']
const MIDDLE = 1
const MOON_SPACING = 334
const SIDE_TILT = 2.5

export function openSampleMoons(): Scene {
  const { fortune } = sampleRun()
  const space = useTableSpace()
  const selected = shallowRef<MoonKey | null>(null)
  const counts = shallowRef<SceneCounts>({ beads: SAMPLE_BEADS, fortune })

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    const row = moonRow(space.value, toggle)

    const is_selected = selected.value !== null

    return floatRow(row, {
      space: space.value,
      card: LARGE_CARD,
      counts: counts.value,
      is_selected
    })
  })

  function toggle(moon: MoonKey) {
    selected.value = selected.value === moon ? null : moon
  }

  return { arrangement, counts }
}

function moonRow(space: TableSpace, onTap: (moon: MoonKey) => void): readonly RestingObject[] {
  const { x, y } = centreSpot(space, { has_loadout: false })

  return MOONS.map((moon, depth) => {
    const side = depth - MIDDLE
    const placement = { x: x + side * MOON_SPACING, y, tilt: side * SIDE_TILT, scale: 1, depth }

    return { id: moon, component: MoonCard, props: { moon }, placement, onTap: () => onTap(moon) }
  })
}
