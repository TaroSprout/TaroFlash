import type { ShallowRef } from 'vue'
import type { StatusChip } from './context'

export type ChipScheduler = {
  onChip: (chip: StatusChip | null) => void
  cancel: () => void
}

function isSameChip(previous: StatusChip | null, next: StatusChip | null): boolean {
  if (!previous || !next) return previous === next

  return (
    previous.x === next.x &&
    previous.y === next.y &&
    previous.width === next.width &&
    previous.height === next.height
  )
}

export function createChipScheduler(status_chip: ShallowRef<StatusChip | null>): ChipScheduler {
  let has_reported = false
  let frame_id: number | undefined
  let pending: StatusChip | null = null

  function apply(chip: StatusChip | null) {
    if (isSameChip(status_chip.value, chip)) return

    status_chip.value = chip
  }

  function flush() {
    frame_id = undefined
    apply(pending)
    pending = null
  }

  function onChip(chip: StatusChip | null) {
    if (!has_reported) {
      has_reported = true
      apply(chip)
      return
    }

    pending = chip
    frame_id ??= requestAnimationFrame(flush)
  }

  function cancel() {
    if (frame_id !== undefined) cancelAnimationFrame(frame_id)
    frame_id = undefined
    pending = null
  }

  return { onChip, cancel }
}
