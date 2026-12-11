import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { TARGET_REACH } from '@shared/rewards'
import { observeElementSize, readElementSize } from '@/layout-context'
import { labelBlockers } from './label-blockers'
import { fitWindow, windowedAt } from './track-window'

type WindowedMark = { at: number; rank: number }

type TrackWindowSource = {
  frame: Readonly<Ref<HTMLElement | null>>
  labels: readonly HTMLElement[]
  marks: () => readonly WindowedMark[]
  span: () => number
}

const LABEL_GAP_PX = 6

export function useTrackWindow({ frame, labels, marks, span }: TrackWindowSource) {
  const track_width = ref(0)
  const label_widths = ref<number[]>([])

  let unobserve: (() => void) | undefined

  const track_window = computed(() => {
    const window_marks = marks().map((mark, index) => ({
      at: mark.at,
      width: label_widths.value[index] ?? 0
    }))
    const track_span = span()

    return fitWindow({
      marks: window_marks,
      track_px: track_width.value,
      span: track_span,
      target_at: TARGET_REACH,
      gap_px: LABEL_GAP_PX
    })
  })

  const window_style = computed(() => ({
    '--track-from': track_window.value.from,
    '--track-to': track_window.value.to,
    '--track-span': span()
  }))

  const blockers = computed(() => {
    const boxes = marks().map((mark, index) => {
      const center = windowedAt(mark.at, track_window.value) * track_width.value
      const half = (label_widths.value[index] ?? 0) / 2

      return { rank: mark.rank, left: center - half, right: center + half }
    })

    return labelBlockers(boxes)
  })

  onMounted(() => {
    if (!frame.value || marks().length === 0) return

    measure()
    unobserve = observeElementSize(frame.value, measure)
  })

  onBeforeUnmount(() => unobserve?.())

  function measure() {
    if (!frame.value) return

    track_width.value = readElementSize(frame.value).width
    label_widths.value = labels.map((el) => readElementSize(el).width)
  }

  return { track_window, window_style, blockers }
}
