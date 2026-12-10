import { computed, shallowRef } from 'vue'

type CardPreviewOptions = {
  previewed_id: () => number | undefined
  revealed: () => boolean
}

type PreviewReveal = {
  card_id: number | undefined
  progress: number
  duration: number
}

const HIDDEN = { progress: 0, duration: 0 }

const FULL = { progress: 1, duration: 0 }

export function useCardPreview({ previewed_id, revealed }: CardPreviewOptions) {
  const reveal = shallowRef<PreviewReveal | null>(null)

  const shown = computed(() => {
    const current = reveal.value

    if (revealed()) return FULL
    if (!current || current.card_id !== previewed_id()) return HIDDEN

    return current
  })

  const preview_style = computed(() => {
    const { progress, duration } = shown.value

    return {
      opacity: progress,
      transform: `scale(${0.9 + 0.1 * progress})`,
      transition: duration
        ? `opacity ${duration}s ease-out, transform ${duration}s ease-out`
        : 'none'
    }
  })

  function onDragProgress(progress: number, duration: number) {
    reveal.value = { card_id: previewed_id(), progress, duration }
  }

  return { preview_style, onDragProgress }
}
