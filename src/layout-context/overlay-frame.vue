<script setup lang="ts">
import LayoutFrame from './frame.vue'
import { OVERLAY_LAYERS, type OverlayLayer } from './overlay-layers'

const LAYER_CLASSES: Record<OverlayLayer, string> = {
  dialogs: '@container/dialogs flex items-center justify-center [--dock-clearance:0px]',
  popovers: '@container/popovers',
  toasts:
    '@container/toasts flex flex-col items-center gap-2 pt-safe-4 pl-[max(16px,env(safe-area-inset-left))] pr-[calc(max(16px,env(safe-area-inset-right))+var(--dock-lane-width))] pb-[calc(16px+max(env(safe-area-inset-bottom),var(--dock-clearance)))] side-dock:items-end side-dock:pt-(--header-height) desktop:items-end desktop:pt-(--header-height)',
  notices:
    '@container/notices flex items-center justify-center px-safe-4 pt-safe-0 pb-keyboard [--dock-clearance:0px]'
}
</script>

<template>
  <layout-frame data-testid="overlay-frame" class="pointer-events-none fixed inset-0 z-100">
    <div
      v-for="layer in OVERLAY_LAYERS"
      :key="layer"
      :data-overlay-layer="layer"
      :data-testid="`overlay-frame__layer-${layer}`"
      class="pointer-events-none touch-none absolute inset-0 isolate"
      :class="LAYER_CLASSES[layer]"
    ></div>
  </layout-frame>
</template>
