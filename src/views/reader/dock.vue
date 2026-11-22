<script setup lang="ts">
import ReaderControls from './controls.vue'
import TranslationBand from './translation-band.vue'
import type { AudioPlayer } from './composables/audio-player'
import type { PageBand } from './composables/page-content'

type ReaderDockProps = {
  player: AudioPlayer
  band: PageBand
  settingsOpen: boolean
  scrubberLayout: 'inline' | 'stacked'
}

const { player, band, settingsOpen, scrubberLayout } = defineProps<ReaderDockProps>()

const emit = defineEmits<{ (e: 'open-settings'): void; (e: 'close-settings'): void }>()
</script>

<template>
  <div
    aria-hidden="true"
    class="reader-dock-surface absolute inset-y-0 left-0 bg-surface"
    :style="{ right: 'calc(var(--reader-feather) * -1)' }"
  />

  <translation-band class="relative mb-(--reader-feather)" v-bind="band" />

  <div
    data-testid="reader__controls"
    class="pointer-events-auto relative mb-(--reader-controls-foot) flex h-(--reader-controls-h) items-center"
  >
    <reader-controls
      :player="player"
      :scrubber-layout="scrubberLayout"
      :settings-open="settingsOpen"
      @open-settings="emit('open-settings')"
      @close-settings="emit('close-settings')"
    />
  </div>
</template>

<style scoped>
.reader-dock-surface {
  -webkit-mask-image:
    linear-gradient(to bottom, transparent, #000 1rem),
    linear-gradient(to left, transparent, #000 var(--reader-feather));
  -webkit-mask-composite: source-in;
  mask-image:
    linear-gradient(to bottom, transparent, #000 1rem),
    linear-gradient(to left, transparent, #000 var(--reader-feather));
  mask-composite: intersect;
}
</style>
