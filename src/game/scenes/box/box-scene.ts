import { computed, type Ref } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { BoxGroup } from '@/game/components/box/size'
import BoxesIcon from '@/game/components/boxes-icon/index.vue'
import { rowSpots, studySpot } from '@/game/scenes/table/box-spots'
import type { TableBox } from '@/game/scenes/table/table-scene'
import type { Arrangement, Placement, StageObject, TableSpace } from '@/game/stage'
import type { GoTo, Scene, SceneAction } from '@/game/use-game'
import { t } from '@/i18n'
import { awaySpot, boxesIconPlacement, openedBoxSpot } from './opened-spots'

export type OpenableBox = TableBox & { groups: readonly BoxGroup[]; loose: boolean }

type OpenedBox = {
  boxes: Readonly<Ref<readonly OpenableBox[]>>
  box_id: string
  space: Readonly<Ref<TableSpace | null>>
  goTo: GoTo
}

export function useBoxScene({ boxes, box_id, space, goTo }: OpenedBox): Scene {
  const opened_stop = computed(() => boxes.value.findIndex(({ id }) => id === box_id))

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    const icon = iconLeadingBack(space.value)

    return [...boxObjects(space.value), icon]
  })

  const action = computed<SceneAction | null>(() => {
    if (!space.value || opened_stop.value < 0) return null

    return {
      label: t('table-scene.study-button'),
      spot: studySpot(space.value),
      onPress: () => goTo({ at: 'session', box_id })
    }
  })

  function boxObjects(on: TableSpace): StageObject[] {
    const spotAt = rowSpots(on)

    return boxes.value.map((box, stop) => {
      if (stop === opened_stop.value) return openedBox(box, on)

      const in_row = spotAt(stop - opened_stop.value)
      const away = awaySpot(in_row, on)

      return boxAway(box, { ...away, depth: 0 })
    })
  }

  function iconLeadingBack(on: TableSpace): StageObject {
    return {
      id: 'boxes-icon',
      component: BoxesIcon,
      placement: { ...boxesIconPlacement(on), depth: 0 },
      onTap: () => goTo({ at: 'table', box_id })
    }
  }

  return { arrangement, action }
}

function openedBox({ id, name, wood, groups, loose }: OpenableBox, space: TableSpace): StageObject {
  return {
    id,
    component: GameBox,
    props: { name, wood, lid: 'up', contents: 'groups', groups, loose },
    placement: { ...openedBoxSpot(space), depth: 0 }
  }
}

function boxAway({ id, name, wood }: OpenableBox, placement: Placement): StageObject {
  return { id, component: GameBox, props: { name, wood, lid: 'shut' }, placement }
}
