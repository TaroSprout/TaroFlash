import { clamp } from '@/utils/clamp'
import { springHome } from './landing-spring'
import type { SelectedStop } from './selected-stop'
import { useSettling } from './settling'
import type { SlotPull } from './slot-pull'
import type { TrackPosition } from './track-position'

type SlotSlideOptions = {
  position: TrackPosition
  selection: SelectedStop
  pull: SlotPull
  snap: () => number
  onChoose?: () => void
  onMove: () => void
}

type Entry = { speed?: number; onArrive?: () => void }

export type SlotSlide = ReturnType<typeof useSlotSlide>

const ARRIVED_WITHIN = 0.1

export function useSlotSlide(options: SlotSlideOptions) {
  const { position, selection, pull, snap, onChoose, onMove } = options
  const settling = useSettling()

  let away = 0
  let moving_at = 0
  let onArrive: (() => void) | undefined

  function slideInto(next: number, entry: Entry = {}) {
    const last = selection.lastStop()
    const stop = clamp(next, 0, last)
    const from = position.raw() - stop - pull.offset()
    const is_new = stop !== selection.selected_stop.value

    onArrive = entry.onArrive
    if (is_new) selection.select(stop)

    settling.stop()
    const speed = entry.speed ?? moving_at
    moveAway(from)

    if (from !== 0) spring(from, speed)
    if (is_new) onChoose?.()
  }

  function spring(from: number, speed: number) {
    const tension = snap()
    const tween = springHome({ from, speed, snap: tension, onMove: moveAway })

    settling.play(tween)
  }

  function sitOn(stop: number) {
    settling.stop()
    selection.select(stop)
    away = 0
    position.moveTo(stop)
  }

  function moveAway(next: number, speed = 0) {
    away = next
    moving_at = speed
    draw()
  }

  function draw() {
    position.from_selected = away + pull.offset()
    position.report()
    onMove()
    arrive()
  }

  function arrive() {
    if (Math.abs(away) > ARRIVED_WITHIN) return

    const arrived = onArrive
    onArrive = undefined
    arrived?.()
  }

  return { slideInto, sitOn, draw }
}
