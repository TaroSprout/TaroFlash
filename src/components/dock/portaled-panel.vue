<script setup lang="ts">
import { provide, shallowRef, watch } from 'vue'
import AnchoredPopover from './anchored-popover.vue'
import { portaledPanelKey } from './portaled-panel-key'
import { usePortaledPanel, type PanelPopover } from './use-portaled-panel'

type PortaledPanelProps = {
  name: PanelPopover
}

const { name } = defineProps<PortaledPanelProps>()
defineSlots<{ default(): unknown }>()

const { root, is_open, close } = usePortaledPanel(name)
const is_hidden = shallowRef(!is_open.value)

function onAfterLeave() {
  if (!is_open.value) is_hidden.value = true
}

watch(is_open, (open) => {
  if (open) is_hidden.value = false
})

provide(portaledPanelKey, { close })
</script>

<template>
  <anchored-popover :name="name" keep_mounted @after-leave="onAfterLeave">
    <div
      ref="root"
      :data-testid="`portaled-panel-${name}`"
      data-station="float"
      class="rounded-7 bg-surface p-4"
      :hidden="is_hidden"
      :inert="!is_open"
    >
      <slot />
    </div>
  </anchored-popover>
</template>
