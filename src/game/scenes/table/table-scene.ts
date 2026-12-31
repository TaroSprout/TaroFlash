import { computed, shallowRef, type Ref } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { BoxWood } from '@/game/components/box/woods'
import {
  DEFAULT_MOVE,
  type Arrangement,
  type Drag,
  type Placement,
  type StageObject,
  type SwipeDirection,
  type TableSpace
} from '@/game/stage'
import type { GoTo, Scene, SceneAction } from '@/game/use-game'
import { t } from '@/i18n'
import { emitSfx } from '@/sfx/bus'
import { rowSpots, studySpot } from './box-spots'

export type TableBox = { id: string; name: string; wood: BoxWood }

type Table = {
  boxes: Readonly<Ref<readonly TableBox[]>>
  space: Readonly<Ref<TableSpace | null>>
  goTo: GoTo
}

type BoxSpot = Omit<Placement, 'depth'>

const ROW_DRAG: Drag = { axis: 'x', tilt: 0, back: DEFAULT_MOVE }
const IN_ROW = { component: GameBox, drag: ROW_DRAG }

export function useTableScene({ boxes, space, goTo }: Table): Scene {
  const selected_id = shallowRef<string | null>(null)

  const selected_index = computed(() => {
    const index = boxes.value.findIndex(({ id }) => id === selected_id.value)

    return Math.max(index, 0)
  })

  const arrangement = computed<Arrangement>(() => {
    if (!space.value) return []

    const spotAt = rowSpots(space.value)

    return boxes.value.map((box, index) => {
      const steps = index - selected_index.value
      const spot = spotAt(steps)

      return steps === 0 ? selectedBox(box, spot) : closedBox(box, spot)
    })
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

  function selectedBox({ id, name, wood }: TableBox, spot: BoxSpot): StageObject {
    const props = { name, wood, look: 'selected' }

    return { ...IN_ROW, id, props, placement: { ...spot, depth: 1 }, onSwipe: selectBeside }
  }

  function closedBox({ id, name, wood }: TableBox, spot: BoxSpot): StageObject {
    const props = { name, wood, look: 'closed' }
    const placement = { ...spot, depth: 0 }

    return { ...IN_ROW, id, props, placement, onTap: () => select(id), onSwipe: selectBeside }
  }

  function selectBeside(direction: SwipeDirection) {
    const step = direction === 'left' ? 1 : -1
    const beside = boxes.value[selected_index.value + step]

    if (beside) select(beside.id)
  }

  function select(id: string) {
    emitSfx('ui.select')
    selected_id.value = id
  }

  return { arrangement, action }
}
