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
const LEAN_FADES_BY = 0.06

const BOX_FEEL: Feel = { hold: 0.5, give: 0.12, snap: 22, lag: 0.5 }

export function useBoxRow({ boxes, space }: RowOfBoxes) {
  const is_near_centre = shallowRef(true)
  let leave: (() => void) | undefined

  const across = useSlottedTrack({
    stops: () => boxes.value.map(({ id }) => id),
    onPass: tickPast,
    feel: () => BOX_FEEL
  })

  const feel_down = computed(() => (space.value ? feelOverHeight(space.value) : BOX_FEEL))

  const down = useSlottedTrack({
    stops: () => DEPTHS,
    feel: () => feel_down.value,
    onChoose: () => leave?.()
  })

  across.follow(checkNearCentre)

  const laid_row = computed(() => space.value && rowOn(space.value))
  const row = computed(() => (boxes.value.length > 0 ? laid_row.value : null))

  function rowOn(on: TableSpace): Row {
    return {
      x: across,
      y: { track: down, span: on.height },
      isLocked: (axis) => axis === 'x' && isOpened(),
      lookAt: boxLooks(on)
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

  function standAt({ depth, box_id, onLeave }: Stand) {
    leave = onLeave

    if (box_id) across.startOn(box_id)

    down.startOn(depth)
  }

  return { boxes, space, across, down, row, is_near_centre, standAt }
}

function feelOverHeight(space: TableSpace): Feel {
  const next_box = rowSpots(space)(1)
  const box_step = next_box.x - space.width / 2
  const share = box_step / space.height

  return { ...BOX_FEEL, hold: BOX_FEEL.hold * share, give: BOX_FEEL.give * share }
}

function leanOf(depth: number): number {
  const from_end = depth - Math.round(depth)

  return from_end * Math.exp(-((from_end / LEAN_FADES_BY) ** 2))
}

export function boxLooks(space: TableSpace): Row['lookAt'] {
  const spotAt = rowSpots(space)
  const opened = openedBoxSpot(space)

  return (stop, { x, y }) => {
    const steps = stop - x
    const on_table = spotAt(steps)
    const away = awaySpot(on_table, space)
    const nearness = clamp(1 - Math.abs(steps), 0, 1)
    const in_box = mixPoses(away, opened, nearness)
    const depth = clamp(y, 0, 1)
    const look = mixPoses(on_table, in_box, depth)
    const lean = leanOf(depth) * nearness

    return { ...look, y: look.y - (y - depth + lean) * space.height }
  }
}
