import { computed, shallowRef, type Ref } from 'vue'
import type { BoxGroup } from '@/game/components/box/size'
import type { BoxWood } from '@/game/components/box/woods'
import { mixPoses, useSlottedTrack, type Feel, type Row, type TableSpace } from '@/game/stage'
import { tap } from '@/platform/haptics'
import { emitSfx } from '@/sfx/bus'
import { clamp } from '@/utils/clamp'
import { awaySpot, openedBoxSpot } from './box/opened-spots'
import { isNearlySettled, rowSpots } from './table/box-spots'

export type TableBox = {
  id: string
  name: string
  wood: BoxWood
  groups: readonly BoxGroup[]
  loose: boolean
}

type RowOfBoxes = {
  boxes: Readonly<Ref<readonly TableBox[]>>
  space: Readonly<Ref<TableSpace | null>>
}

type Depth = 'table' | 'box'

type Stand = { depth: Depth; box_id?: string; onLeave: () => void }

export type BoxRow = ReturnType<typeof useBoxRow>

const DEPTHS: readonly Depth[] = ['table', 'box']

const RESTS_WITHIN = 0.0005

const BOX_FEEL: Feel = { hold: 0.5, give: 0.12, snap: 22, lag: 0.5 }
const DOWN_FEEL: Feel = { hold: 0.2, give: 0.09, snap: 22, lag: 0 }

export function useBoxRow({ boxes, space }: RowOfBoxes) {
  const is_near_centre = shallowRef(true)
  let leave: (() => void) | undefined

  const across = useSlottedTrack({
    stops: () => boxes.value.map(({ id }) => id),
    onPass: tickPast,
    feel: () => BOX_FEEL
  })

  const down = useSlottedTrack({
    stops: () => DEPTHS,
    feel: () => DOWN_FEEL,
    onChoose: () => leave?.()
  })

  let rested_at = down.at()

  across.follow(checkNearCentre)
  down.follow(noteRest)

  const laid_row = computed(() => space.value && rowOn(space.value))
  const row = computed(() => (boxes.value.length > 0 ? laid_row.value : null))

  function rowOn(on: TableSpace): Row {
    return {
      x: across,
      y: { track: down, span: on.height },
      isLocked: (axis) => axis === 'x' && isOpened(),
      lookAt: boxLooks(on, () => rested_at)
    }
  }

  function isOpened(): boolean {
    return DEPTHS[down.selected_stop.value] === 'box'
  }

  function tickPast() {
    emitSfx('gesture.tick')
    tap()
  }

  function checkNearCentre() {
    const steps = across.selected_stop.value - across.at()

    is_near_centre.value = isNearlySettled(steps)
  }

  function noteRest() {
    const depth = down.at()
    const nearest = Math.round(depth)

    if (Math.abs(depth - nearest) < RESTS_WITHIN) rested_at = nearest
  }

  function standAt({ depth, box_id, onLeave }: Stand) {
    leave = onLeave

    if (box_id) across.startOn(box_id)

    down.startOn(depth)
  }

  return { boxes, space, across, down, row, is_near_centre, standAt }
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
