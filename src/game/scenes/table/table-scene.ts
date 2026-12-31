import { computed, onScopeDispose } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { BoxRow, TableBox } from '@/game/scenes/box-row'
import type { Arrangement, Row, StageObject } from '@/game/stage'
import type { GoTo, Scene, SceneAction } from '@/game/use-game'
import { t } from '@/i18n'
import { emitSfx } from '@/sfx/bus'
import { studySpot } from './box-spots'

type Table = { box_row: BoxRow; starts_on?: string; goTo: GoTo }

export function useTableScene({ box_row, starts_on, goTo }: Table): Scene {
  const { boxes, space, across, down, row, is_near_centre } = box_row

  let is_left = false

  box_row.standAt({ depth: 'table', box_id: starts_on, onLeave: openBox })

  const arrangement = computed<Arrangement>(() => {
    const laid = row.value

    return laid ? boxes.value.map((box, stop) => boxInRow(box, stop, laid)) : []
  })

  const action = computed<SceneAction | null>(() => {
    const box = boxes.value[across.selected_stop.value]

    if (!space.value || !box) return null

    return {
      label: t('table-scene.study-button'),
      spot: studySpot(space.value),
      onPress: () => goTo({ at: 'session', box_id: box.id })
    }
  })

  onScopeDispose(() => {
    is_left = true
  })

  function boxInRow(box: TableBox, stop: number, laid: Row): StageObject {
    const { id, name, wood, groups, loose } = box
    const is_selected = stop === across.selected_stop.value
    const is_off_centre = is_selected && !is_near_centre.value

    return {
      id,
      component: GameBox,
      props: { name, wood, groups, loose, lid: 'shut', is_off_centre },
      ride: { row: laid, stop },
      depth: 0,
      onTap: () => tapBox(stop)
    }
  }

  function tapBox(stop: number) {
    across.settleOn(stop, () => {
      if (!is_left) down.settleOn(1)
    })
  }

  function openBox() {
    const { id: box_id } = boxes.value[across.selected_stop.value]

    emitSfx('ui.select')
    goTo({ at: 'box', box_id })
  }

  return { arrangement, row, action }
}
