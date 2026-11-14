<script setup lang="ts">
import { provide } from 'vue'
import AnchoredPopover from './anchored-popover.vue'
import { portaledPanelKey } from './portaled-panel-key'
import { usePortaledPanel, type PanelPopover } from './use-portaled-panel'

type PortaledPanelProps = {
  name: PanelPopover
}

const { name } = defineProps<PortaledPanelProps>()
defineSlots<{ default(): unknown }>()

const { root, is_open, close } = usePortaledPanel(name)

provide(portaledPanelKey, { close })
</script>

<template>
  <anchored-popover :name="name">
    <div
      ref="root"
      :data-testid="`portaled-panel-${name}`"
      data-station="float"
      class="rounded-7 bg-surface p-4"
      :hidden="!is_open"
      :inert="!is_open"
    >
      <slot />
    </div>
  </anchored-popover>
</template>
