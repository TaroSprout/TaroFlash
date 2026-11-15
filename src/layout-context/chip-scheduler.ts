import type { ShallowRef } from 'vue'
import { hasSameValues } from '@/utils/object'
import type { StatusChip } from './context'
import { createFrameBatch } from './frame-batch'

export type ChipScheduler = {
  onChip: (chip: StatusChip | null) => void
  cancel: () => void
}

const CHIP_FRAME_KEYS = ['x', 'y', 'width', 'height', 'axis_x'] as const

function isSameChip(previous: StatusChip | null, next: StatusChip | null): boolean {
  if (!previous || !next) return previous === next

  return hasSameValues(previous, next, CHIP_FRAME_KEYS)
}

export function createChipScheduler(status_chip: ShallowRef<StatusChip | null>): ChipScheduler {
  let has_reported = false

  function apply(chip: StatusChip | null) {
    if (isSameChip(status_chip.value, chip)) return

    status_chip.value = chip
  }

  const batch = createFrameBatch(apply)

  function onChip(chip: StatusChip | null) {
    if (!has_reported) {
      has_reported = true
      apply(chip)
      return
    }

    batch.queue(chip)
  }

  return { onChip, cancel: batch.cancel }
}
