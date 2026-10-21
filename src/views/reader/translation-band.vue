<script setup lang="ts">
// Reads as the page's next paragraph: it hangs from the text above, a paragraph's
// gap below it, and a translation taller than its footprint scrolls.
type TranslationBandProps = {
  // Reserved height (px) for this page's band, from the pagination footprint.
  height: number
  // The sentence translation this page shows.
  translation: string | null
}

const { height, translation } = defineProps<TranslationBandProps>()
</script>

<template>
  <div
    data-testid="reader-band"
    class="shrink-0 overflow-hidden pt-6"
    :style="{ height: `${height}px` }"
  >
    <div
      data-testid="reader-band__scroll"
      class="flex h-full flex-col overflow-y-auto text-lg text-ink-muted leading-[1.5]"
    >
      <div class="mt-auto">{{ translation }}</div>
    </div>
  </div>
</template>
