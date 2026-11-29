import { computed, ref, watch } from 'vue'

type CardPreviewOptions = {
  previewed_id: () => number | undefined
  covered_by: () => string | undefined
}

export function useCardPreview({ previewed_id, covered_by }: CardPreviewOptions) {
  const preview_progress = ref(0)
  const preview_transition_duration = ref(0)

  const preview_style = computed(() => ({
    opacity: preview_progress.value,
    transform: `scale(${0.9 + 0.1 * preview_progress.value})`,
    transition: preview_transition_duration.value
      ? `opacity ${preview_transition_duration.value}s ease-out, transform ${preview_transition_duration.value}s ease-out`
      : 'none'
  }))

  function onDragProgress(progress: number, duration: number) {
    preview_transition_duration.value = duration
    preview_progress.value = progress
  }

  function hidePreview() {
    preview_progress.value = 0
    preview_transition_duration.value = 0
  }

  watch(previewed_id, hidePreview)

  watch(covered_by, (key) => {
    if (key) hidePreview()
  })

  return { preview_style, onDragProgress }
}
