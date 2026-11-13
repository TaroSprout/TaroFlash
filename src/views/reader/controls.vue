<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiPopover from '@/components/ui-kit/popover.vue'
import OverlayLayer from '@/overlay/layer.vue'
import type { PlacementOption } from '@/overlay/types'
import Scrubber from './scrubber.vue'
import ReaderSettings from './reader-settings.vue'
import { injectReaderLayout } from './composables/reader-layout'
import { emitSfx } from '@/sfx/bus'
import type { AudioPlayer } from './composables/audio-player'

type PagedControlsProps = {
  player: AudioPlayer
  settingsOpen?: boolean
  scrubberLayout?: 'inline' | 'stacked'
}

const SKIP_SECONDS = 10

const {
  player,
  settingsOpen = false,
  scrubberLayout = 'inline'
} = defineProps<PagedControlsProps>()

const emit = defineEmits<{ (e: 'open-settings'): void; (e: 'close-settings'): void }>()

const { t } = useI18n()

const settings_trigger = useTemplateRef<HTMLElement>('settings_trigger')

const SETTINGS_PLACEMENT: PlacementOption = {
  anchor: () => settings_trigger.value ?? undefined,
  side: 'top',
  gap: 4,
  fallback_placements: ['top', 'bottom']
}

const is_playing = computed(() => player.is_playing.value)

// Desktop shows the settings in a popover on the trigger; mobile leaves them to the
// reader's sheet. Gated so the popover's outside-click listener never attaches on mobile.
const layout = injectReaderLayout()
const is_mobile = computed(() => layout.value.mode === 'phone')
const popover_open = computed(() => settingsOpen && !is_mobile.value)

function settingsTriggerEl() {
  return settings_trigger.value ?? undefined
}

function toggleSettings() {
  if (settingsOpen) emit('close-settings')
  else emit('open-settings')
}

function toggle() {
  emitSfx(player.is_playing.value ? 'dialog.open' : 'ui.press')
  if (player.is_playing.value) player.pause()
  else player.play()
}

function skipForward() {
  emitSfx('ui.press')
  player.skip(SKIP_SECONDS)
}

function skipBack() {
  emitSfx('ui.press')
  player.skip(-SKIP_SECONDS)
}
</script>

<template>
  <div
    data-testid="paged-controls"
    class="flex w-full min-w-0 items-center text-ink-muted"
    :class="layout.compact ? 'gap-3' : 'gap-4'"
  >
    <button
      data-testid="paged-controls__toggle"
      type="button"
      data-palette="brand"
      :aria-label="
        is_playing ? t('lesson-view.audio.pause-button') : t('lesson-view.audio.play-button')
      "
      class="flex size-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full text-(--color-accent-text) transition active:scale-95 hover:text-(--color-accent)"
      @pointerup="toggle"
    >
      <ui-icon :src="is_playing ? 'pause' : 'play'" class="size-7" />
    </button>

    <button
      data-testid="paged-controls__skip-back"
      type="button"
      :aria-label="t('lesson-view.audio.skip-back-button')"
      class="flex shrink-0 cursor-pointer touch-manipulation items-center justify-center transition active:scale-95 hover:text-ink"
      @pointerup="skipBack"
    >
      <ui-icon src="skip-backward-10" class="size-6" />
    </button>

    <button
      data-testid="paged-controls__skip-forward"
      type="button"
      :aria-label="t('lesson-view.audio.skip-forward-button')"
      class="flex shrink-0 cursor-pointer touch-manipulation items-center justify-center transition active:scale-95 hover:text-ink"
      @pointerup="skipForward"
    >
      <ui-icon src="skip-forward-10" class="size-6" />
    </button>

    <scrubber :player="player" :layout="scrubberLayout" />

    <button
      ref="settings_trigger"
      data-testid="paged-controls__settings"
      type="button"
      :aria-label="t('audio-reader.reader-settings.trigger')"
      :aria-expanded="settingsOpen"
      class="flex shrink-0 cursor-pointer touch-manipulation items-center justify-center transition active:scale-95 hover:text-ink"
      @pointerup="toggleSettings"
    >
      <ui-icon src="page-setting" class="size-6" />
    </button>

    <overlay-layer
      :open="popover_open"
      weight="light"
      :placement="SETTINGS_PLACEMENT"
      :opener="settingsTriggerEl"
      @close="emit('close-settings')"
    >
      <ui-popover
        :transition_duration="0"
        shadow="bevel-sm"
        station="float"
        :arrow_size="12"
        data-testid="paged-controls__settings-popover"
      >
        <div data-testid="paged-controls__settings-panel" class="w-80 rounded-7 bg-surface p-5">
          <reader-settings :player="player" :show_header="false" @close="emit('close-settings')" />
        </div>
      </ui-popover>
    </overlay-layer>
  </div>
</template>
