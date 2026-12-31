import { computed, shallowRef, type Ref } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { BoxWood } from '@/game/components/box/woods'
import {
  useTrack,
  type Arrangement,
  type Row,
  type StageObject,
  type TableSpace,
  type Track
} from '@/game/stage'
import type { GoTo, Scene, SceneAction } from '@/game/use-game'
import { t } from '@/i18n'
import { emitSfx } from '@/sfx/bus'
import { isNearlySettled, rowSpots, studySpot } from './box-spots'

export type TableBox = { id: string; name: string; wood: BoxWood }

type Table = {
  boxes: Readonly<Ref<readonly TableBox[]>>
  space: Readonly<Ref<TableSpace | null>>
  goTo: GoTo
}

export function useTableScene({ boxes, space, goTo }: Table): Scene {
  const selected_id = shallowRef<string | null>(null)
  const is_near_centre = shallowRef(true)

  const selected_index = computed(() => {
    const index = boxes.value.findIndex(({ id }) => id === selected_id.value)

    return Math.max(index, 0)
  })

  const track = useTrack({
    lastStop: () => boxes.value.length - 1,
    chosenStop: () => selected_index.value,
    onChoose: select
  })

  track.follow(checkNearCentre)

  const laid_row = computed(() => space.value && rowOn(space.value, track))
  const row = computed(() => (boxes.value.length > 0 ? laid_row.value : null))

  const arrangement = computed<Arrangement>(() => {
    const laid = laid_row.value

    return laid ? boxes.value.map((box, stop) => boxInRow(box, stop, laid)) : []
  })

  const action = computed<SceneAction | null>(() => {
    const box = boxes.value[selected_index.value]

    if (!space.value || !box) return null

    return {
      label: t('table-scene.study-button'),
      spot: studySpot(space.value),
      onPress: () => goTo({ at: 'session', box_id: box.id })
    }
  })

  function boxInRow({ id, name, wood }: TableBox, stop: number, laid: Row): StageObject {
    const is_selected = stop === selected_index.value
    const look = is_selected ? 'selected' : 'closed'
    const is_off_centre = is_selected && !is_near_centre.value

    return {
      id,
      component: GameBox,
      props: { name, wood, look, is_off_centre },
      ride: { row: laid, stop },
      depth: 0,
      onTap: () => track.settleOn(stop)
    }
  }

  function select(stop: number) {
    emitSfx('ui.select')
    selected_id.value = boxes.value[stop].id
    checkNearCentre()
  }

  function checkNearCentre() {
    const steps = selected_index.value - track.at()

    is_near_centre.value = isNearlySettled(steps)
  }

  return { arrangement, row, action }
}

function rowOn(space: TableSpace, track: Track): Row {
  const spotAt = rowSpots(space)

  return { track, lookAt: (stop, at) => spotAt(stop - at) }
}
