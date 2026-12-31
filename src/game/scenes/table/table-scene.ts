import { computed, shallowRef, type Ref } from 'vue'
import GameBox from '@/game/components/box/index.vue'
import type { BoxWood } from '@/game/components/box/woods'
import {
  useTrack,
  type Arrangement,
  type Ride,
  type StageObject,
  type TableSpace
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

type BoxRide = { box: TableBox; ride: Ride }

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

  const rides = computed<BoxRide[]>(() => {
    if (!space.value) return []

    const spotAt = rowSpots(space.value)

    return boxes.value.map((box, stop) => {
      const lookAt = (at: number) => spotAt(stop - at)

      return { box, ride: { track, stop, lookAt } }
    })
  })

  const arrangement = computed<Arrangement>(() => rides.value.map(boxInRow))

  const action = computed<SceneAction | null>(() => {
    const box = boxes.value[selected_index.value]

    if (!space.value || !box) return null

    return {
      label: t('table-scene.study-button'),
      spot: studySpot(space.value),
      onPress: () => goTo({ at: 'session', box_id: box.id })
    }
  })

  function boxInRow({ box: { id, name, wood }, ride }: BoxRide): StageObject {
    const { stop, lookAt } = ride
    const is_selected = stop === selected_index.value
    const look = is_selected ? 'selected' : 'closed'
    const is_off_centre = is_selected && !is_near_centre.value

    return {
      id,
      component: GameBox,
      props: { name, wood, look, is_off_centre },
      placement: { ...lookAt(selected_index.value), depth: 0 },
      ride,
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

  return { arrangement, action }
}
