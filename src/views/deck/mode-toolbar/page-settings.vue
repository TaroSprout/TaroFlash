<script setup lang="ts">
import UiButton from '@/components/ui-kit/button.vue'
import UiPopover from '@/components/ui-kit/popover.vue'
import OverlayLayer from '@/overlay/layer.vue'
import type { PlacementOption } from '@/overlay/types'
import PageSettingsPanel from './page-settings-panel.vue'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { computed, inject, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ButtonProps } from '@/components/ui-kit/button.vue'

type PageSettingsProps = {
  size?: ButtonProps['size']
}

const { size = 'base' } = defineProps<PageSettingsProps>()

const { t } = useI18n()

const { is_desktop_page_settings_open, openPageSettings, closePageSettings } =
  inject(deckViewShellKey)!
const trigger = useTemplateRef<HTMLElement>('trigger')

const PLACEMENT: PlacementOption = {
  anchor: () => trigger.value ?? undefined,
  side: 'bottom',
  gap: 4
}

const desktop_open = computed(() => is_desktop_page_settings_open.value)

function triggerEl() {
  return trigger.value ?? undefined
}

function toggle() {
  if (is_desktop_page_settings_open.value) closePageSettings()
  else openPageSettings()
}
</script>

<template>
  <div ref="trigger" data-testid="page-settings">
    <ui-button
      neutral
      data-testid="page-settings__trigger"
      :size="size"
      icon-left="page-setting"
      icon-only
      :data-active="desktop_open"
      @press="toggle"
    >
      {{ t('deck-view.page-settings.trigger') }}
    </ui-button>
  </div>

  <overlay-layer
    :open="desktop_open"
    weight="light"
    :placement="PLACEMENT"
    :opener="triggerEl"
    @close="closePageSettings"
  >
    <ui-popover :transition_duration="0" shadow="bevel-sm" station="float" :arrow_size="12">
      <div data-testid="page-settings__panel" data-station="float" class="rounded-7 bg-surface p-4">
        <page-settings-panel />
      </div>
    </ui-popover>
  </overlay-layer>
</template>
