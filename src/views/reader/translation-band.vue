<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue'
import { bandMotionSafe, resizeBand, setBand } from '@/utils/animations/reader-band'

type TranslationBandProps = {
  height: number
  translation: string | null
  capped: boolean
}

const { height, translation, capped } = defineProps<TranslationBandProps>()

const band = useTemplateRef<HTMLElement>('band')

onMounted(() => {
  if (band.value) setBand(band.value, height)
})

function onHeight(next: number) {
  const el = band.value

  if (!el) return
  if (!bandMotionSafe()) return setBand(el, next)

  resizeBand(el, next)
}

watch(() => height, onHeight)
</script>

<template>
  <div
    ref="band"
    data-testid="reader-band"
    class="flex shrink-0 flex-col justify-end overflow-hidden"
    :style="{ pointerEvents: capped ? 'auto' : 'none' }"
  >
    <div
      data-testid="reader-band__scroll"
      class="shrink-0 overflow-y-auto pt-6 text-lg text-ink-muted leading-[1.5]"
      :style="{ maxHeight: `${height}px` }"
    >
      {{ translation }}
    </div>
  </div>
</template>
