import { computed } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { LidPosition } from '@/game/components/box/size'
import BoxesIcon from '@/game/components/boxes-icon/index.vue'
import type { BoxRow, TableBox } from '@/game/scenes/box-row'
import { studySpot } from '@/game/scenes/table/box-spots'
import type { Arrangement, Ride, StageObject, TableSpace } from '@/game/stage'
import type { GoTo, Scene, SceneAction } from '@/game/use-game'
import { t } from '@/i18n'
import { emitSfx } from '@/sfx/bus'
import { boxesIconPlacement } from './opened-spots'

type OpenedBox = { box_row: BoxRow; box_id: string; goTo: GoTo }

export function useBoxScene({ box_row, box_id, goTo }: OpenedBox): Scene {
  const { boxes, space, down, row } = box_row

  box_row.standAt({ depth: 'box', box_id, onLeave: closeBox })

  const opened_stop = computed(() => boxes.value.findIndex(({ id }) => id === box_id))

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    const icon = iconLeadingBack(space.value)

    return [...boxObjects(), icon]
  })

  const action = computed<SceneAction | null>(() => {
    if (!space.value || opened_stop.value < 0) return null

    return {
      label: t('table-scene.study-button'),
      spot: studySpot(space.value),
      onPress: () => goTo({ at: 'session', box_id })
    }
  })

  function closeBox() {
    emitSfx('box.close')
    goTo({ at: 'table', box_id })
  }

  function boxObjects(): StageObject[] {
    const laid = row.value

    if (!laid || opened_stop.value < 0) return []

    return boxes.value.map((box, stop) => {
      const lid = stop === opened_stop.value ? 'up' : 'shut'

      return boxRiding(box, { row: laid, stop }, lid)
    })
  }

  function iconLeadingBack(on: TableSpace): StageObject {
    return {
      id: 'boxes-icon',
      component: BoxesIcon,
      placement: { ...boxesIconPlacement(on), depth: 0 },
      onTap: () => down.settleOn(0)
    }
  }

  return { arrangement, row, action }
}

function boxRiding(box: TableBox, ride: Ride, lid: LidPosition): StageObject {
  const { id, name, wood, groups, loose } = box

  return { id, component: GameBox, props: { name, wood, groups, loose, lid }, ride, depth: 0 }
}
