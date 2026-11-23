<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { overlayTarget } from '@/layout-context'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'
import { useOverlayStore } from './stack'
import { useOverlayGuards } from './behaviors/guards'
import { useOverlayRecede } from './behaviors/recede'
import { useLightDismiss } from './behaviors/light-dismiss'
import { useLayerFocus } from './behaviors/focus'
import OverlayLayer from './layer.vue'
import type { Layer } from './types'

const store = useOverlayStore()

useOverlayGuards()
useLightDismiss()
useLayerFocus()
useOverlayRecede()

const rendered = shallowRef<Layer[]>([])

const scrim_style = computed(() => ({ zIndex: (store.top_modal?.seq ?? 0) * 2 - 1 }))

function onScrimClick() {
  store.top_modal?.requestClose('outside')
}

function keepRendered(mounted: Layer[]) {
  const rendered_ids = rendered.value.map((layer) => layer.id)
  const known = new Set(rendered_ids)
  const added = mounted.filter((layer) => !known.has(layer.id))

  if (added.length > 0) rendered.value = [...rendered.value, ...added]
}

function dropRendered(id: string) {
  rendered.value = rendered.value.filter((layer) => layer.id !== id)
}

watch(() => store.mounted, keepRendered, { immediate: true })
</script>

<template>
  <Teleport defer :to="overlayTarget('stack')">
    <transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
      <div
        v-if="store.top_modal"
        data-testid="overlay-backdrop"
        class="pointer-events-auto fixed inset-0 bg-black/10 tier-full:backdrop-blur-4"
        :style="scrim_style"
        @click="onScrimClick"
      ></div>
    </transition>
  </Teleport>

  <overlay-layer
    v-for="layer in rendered"
    :key="layer.id"
    :layer="layer"
    :weight="layer.weight"
    @after-leave="dropRendered(layer.id)"
  >
    <component :is="layer.mount!.component" v-bind="layer.mount!.props" />
  </overlay-layer>
</template>
