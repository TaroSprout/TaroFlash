<script setup lang="ts">
import { OverlayLayer, type PlacementOption } from '@/overlay'
import ReaderSettings from './reader-settings.vue'
import type { AudioPlayer } from './composables/audio-player'

type SettingsSheetProps = {
  open: boolean
  player: AudioPlayer
}

const { open, player } = defineProps<SettingsSheetProps>()

const emit = defineEmits<{ (e: 'close'): void }>()

const SETTINGS_PLACEMENT: PlacementOption = { base: 'center', sheet_below: '160' }
</script>

<template>
  <overlay-layer :open="open" weight="modal" :placement="SETTINGS_PLACEMENT" @close="emit('close')">
    <div
      data-testid="settings-sheet__panel"
      data-station="float"
      class="pointer-events-auto relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-7 bg-surface px-safe-[var(--dock-px,0px)] pt-(--dock-pt) pb-safe-0 shadow-lg ring-1 ring-line overlay-downgrade:mt-auto overlay-downgrade:rounded-b-none"
    >
      <reader-settings :player="player" @close="emit('close')" />
    </div>
  </overlay-layer>
</template>
