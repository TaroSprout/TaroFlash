import { computed, shallowRef, type Ref } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { BoxGroup, LidPosition } from '@/game/components/box/size'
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

export type TableBox = {
  id: string
  name: string
  wood: BoxWood
  groups: readonly BoxGroup[]
  loose: boolean
}

type Table = {
  boxes: Readonly<Ref<readonly TableBox[]>>
  starts_on?: string
  space: Readonly<Ref<TableSpace | null>>
  goTo: GoTo
}

export function useTableScene({ boxes, starts_on, space, goTo }: Table): Scene {
  const is_near_centre = shallowRef(true)

  const track = useTrack({
    stops: () => boxes.value.map(({ id }) => id),
    onChoose: () => emitSfx('ui.select')
  })

  track.follow(checkNearCentre)

  if (starts_on) track.startOn(starts_on)

  const laid_row = computed(() => space.value && rowOn(space.value, track))
  const row = computed(() => (boxes.value.length > 0 ? laid_row.value : null))

  const arrangement = computed<Arrangement>(() => {
    const laid = laid_row.value

    return laid ? boxes.value.map((box, stop) => boxInRow(box, stop, laid)) : []
  })

  const action = computed<SceneAction | null>(() => {
    const box = boxes.value[track.selected_stop.value]

    if (!space.value || !box) return null

    return {
      label: t('table-scene.study-button'),
      spot: studySpot(space.value),
      onPress: () => goTo({ at: 'session', box_id: box.id })
    }
  })

  function boxInRow(box: TableBox, stop: number, laid: Row): StageObject {
    const { id, name, wood, groups, loose } = box
    const is_selected = stop === track.selected_stop.value
    const is_off_centre = is_selected && !is_near_centre.value
    const lid: LidPosition = is_selected && is_near_centre.value ? 'ajar' : 'shut'

    return {
      id,
      component: GameBox,
      props: { name, wood, groups, loose, lid, is_off_centre },
      ride: { row: laid, stop },
      depth: 0,
      onTap: () => tapBox(id, stop)
    }
  }

  function tapBox(box_id: string, stop: number) {
    const is_settled = stop === track.selected_stop.value && is_near_centre.value

    if (is_settled) openBox(box_id)
    else track.settleOn(stop)
  }

  function openBox(box_id: string) {
    emitSfx('ui.select')
    goTo({ at: 'box', box_id })
  }

  function checkNearCentre() {
    const steps = track.selected_stop.value - track.at()

    is_near_centre.value = isNearlySettled(steps)
  }

  return { arrangement, row, action }
}

function rowOn(space: TableSpace, track: Track): Row {
  const spotAt = rowSpots(space)

  return { x: track, lookAt: (stop, { x }) => spotAt(stop - x) }
}
