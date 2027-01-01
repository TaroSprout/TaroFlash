import { computed, type Ref } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { BoxGroup } from '@/game/components/box/size'
import type { BoxWood } from '@/game/components/box/woods'
import type { TablePlace } from '@/game/place'
import { backOrnament } from '@/game/scenes/box/back-ornament'
import type { Arrangement, Ride, StageObject, TableSpace } from '@/game/stage'
import type { GoTo, Scene, SceneAction } from '@/game/use-game'
import { t } from '@/i18n'
import { useBoxRow } from './box-row'
import { studySpot } from './box-spots'

export type TableBox = {
  id: string
  name: string
  wood: BoxWood
  groups: readonly BoxGroup[]
  loose: boolean
}

type Table = {
  boxes: Readonly<Ref<readonly TableBox[]>>
  space: Readonly<Ref<TableSpace | null>>
  opens_at: TablePlace
  goTo: GoTo
}

export function useTableScene({ boxes, space, opens_at, goTo }: Table): Scene {
  const box_row = useBoxRow({ ids: () => boxes.value.map(({ id }) => id), space, opens_at })
  const { row, selected_id, is_opened, is_near_centre, openBox, goBack } = box_row

  const place = computed<TablePlace>(() => {
    const box_id = selected_id.value

    return is_opened.value && box_id ? { at: 'box', box_id } : { at: 'table', box_id }
  })

  const selected_box = computed(() => boxes.value.find(({ id }) => id === selected_id.value))

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    const laid = boxesInRow()

    return is_opened.value ? [...laid, backOrnament(space.value, goBack)] : laid
  })

  const action = computed<SceneAction | null>(() => {
    if (!space.value || !selected_box.value) return null

    const { id: box_id } = selected_box.value

    return {
      label: t('table-scene.study-button'),
      spot: studySpot(space.value),
      onPress: () => goTo({ at: 'session', box_id })
    }
  })

  function boxesInRow(): StageObject[] {
    const laid = row.value

    if (!laid || !selected_box.value) return []

    return boxes.value.map((box, stop) => boxInRow(box, { row: laid, stop }))
  }

  function boxInRow({ id, name, wood, groups, loose }: TableBox, ride: Ride): StageObject {
    const is_selected = id === selected_id.value
    const lid = is_opened.value && is_selected ? 'up' : 'shut'
    const is_off_centre = is_selected && !is_opened.value && !is_near_centre.value

    return {
      id,
      component: GameBox,
      props: { name, wood, groups, loose, lid, is_off_centre },
      ride,
      depth: 0,
      onTap: is_opened.value ? undefined : () => openBox(ride.stop)
    }
  }

  return { place, arrangement, row, action }
}
