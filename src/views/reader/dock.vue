<script setup lang="ts">
import { PortaledPanel } from '@/components/dock'
import ReaderControls from './controls.vue'
import ReaderSettings from './reader-settings.vue'
import Scrubber from './scrubber.vue'
import TranslationBand from './translation-band.vue'
import type { AudioPlayer } from './composables/audio-player'
import type { PageBand } from './composables/page-content'
import { READER_SETTINGS_POPOVER, useReaderDock } from './composables/reader-dock'
import type { ReaderControlsMode } from '@/utils/reader/layout'

type ReaderDockProps = {
  player: AudioPlayer
  band: PageBand
  settingsOpen: boolean
  scrubberLayout: 'inline' | 'stacked'
  controls: ReaderControlsMode
}

const { player, band, settingsOpen, scrubberLayout, controls } = defineProps<ReaderDockProps>()

const emit = defineEmits<{ (e: 'open-settings'): void; (e: 'close-settings'): void }>()

useReaderDock(player)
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
    <scrubber v-if="controls === 'scrubber'" :player="player" :layout="scrubberLayout" />
    <reader-controls
      v-else
      :player="player"
      :scrubber-layout="scrubberLayout"
      :settings-open="settingsOpen"
      @open-settings="emit('open-settings')"
      @close-settings="emit('close-settings')"
    />
  </div>

  <portaled-panel :name="READER_SETTINGS_POPOVER">
    <div data-testid="reader-dock__settings" class="w-70 max-w-full">
      <reader-settings :player="player" :show_header="false" />
    </div>
  </portaled-panel>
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
