import { computed, shallowRef, type Ref } from 'vue'
import type { TablePlace } from '@/game/place'
import { awaySpot, openedBoxSpot } from '@/game/scenes/box/opened-spots'
import {
  inSlots,
  mixPoses,
  useTrack,
  type Feel,
  type Row,
  type TableSpace,
  type Track
} from '@/game/stage'
import { tap } from '@/platform/haptics'
import { emitSfx } from '@/sfx/bus'
import { clamp } from '@/utils/clamp'
import { boxReach } from './box-reach'
import { isNearlySettled, rowSpots } from './box-spots'

type RowOfBoxes = {
  ids: () => readonly string[]
  space: Readonly<Ref<TableSpace | null>>
  opens_at: TablePlace
}

const DEPTHS: readonly TablePlace['at'][] = ['table', 'box']

const RESTS_WITHIN = 0.0005

const BOX_FEEL: Feel = { hold: 0.5, give: 0.12, snap: 22, lag: 0.5 }
const DOWN_FEEL: Feel = { hold: 0.2, give: 0.09, snap: 22, lag: 0 }

const BOX_GRIP = inSlots(BOX_FEEL)
const DOWN_GRIP = inSlots(DOWN_FEEL)

export function useBoxRow({ ids, space, opens_at }: RowOfBoxes) {
  const is_near_centre = shallowRef(true)
  let opens_on_arrival = false

  const down = useTrack({
    stops: () => DEPTHS,
    starts_on: opens_at.at,
    grip: DOWN_GRIP,
    onChoose: changeDepth
  })

  const is_opened = computed(() => DEPTHS[down.selected_stop.value] === 'box')

  const across = useTrack({
    stops: ids,
    starts_on: opens_at.box_id,
    keepsGone: () => is_opened.value,
    grip: BOX_GRIP,
    onPass: tickPast
  })

  const restedAt = lastRest(down)

  across.follow(checkNearCentre)

  const laid_row = computed(() => space.value && rowOn(space.value))
  const row = computed(() => (ids().length > 0 ? laid_row.value : null))

  function rowOn(on: TableSpace): Row {
    return {
      x: across,
      y: { track: down, span: on.height },
      isLocked: (axis, stop_down) => axis === 'x' && DEPTHS[stop_down] === 'box',
      lookAt: boxLooks(on, restedAt),
      reachAt: (stop, { x, y }) => boxReach(stop - x, y)
    }
  }

  function changeDepth() {
    opens_on_arrival = false

    emitSfx(is_opened.value ? 'box.open' : 'box.close')
  }

  function tickPast() {
    emitSfx('box.pass')
    tap()
  }

  function checkNearCentre() {
    const steps = across.selected_stop.value - across.at()

    is_near_centre.value = isNearlySettled(steps)
  }

  function openBox(stop: number) {
    opens_on_arrival = true

    across.settleOn(stop, arrive)
  }

  function arrive() {
    if (opens_on_arrival) down.settleOn(1)
  }

  function goBack() {
    down.settleOn(0)
  }

  const { selected_id } = across

  return { row, selected_id, is_opened, is_near_centre, openBox, goBack }
}

function lastRest(track: Track): () => number {
  let rested_at = track.at()

  track.follow(noteRest)

  function noteRest() {
    const at = track.at()
    const nearest = Math.round(at)

    if (Math.abs(at - nearest) < RESTS_WITHIN) rested_at = nearest
  }

  return () => rested_at
}

function leanFrom(rested: number, depth: number): number {
  const from_end = depth - rested
  const fades_by = DOWN_FEEL.give * Math.SQRT2

  return from_end * Math.exp(-((from_end / fades_by) ** 2))
}

export function boxLooks(space: TableSpace, restedAt: () => number): Row['lookAt'] {
  const spotAt = rowSpots(space)
  const opened = openedBoxSpot(space)

  return (stop, { x, y }) => {
    const steps = stop - x
    const on_table = spotAt(steps)
    const away = awaySpot(on_table, space)
    const nearness = clamp(1 - Math.abs(steps), 0, 1)
    const in_box = mixPoses(away, opened, nearness)
    const depth = clamp(y, 0, 1)
    const rested = restedAt()
    const look = mixPoses(on_table, in_box, depth)
    const lean = leanFrom(rested, depth) * nearness

    return { ...look, y: look.y - (y - depth + lean) * space.height }
  }
}
