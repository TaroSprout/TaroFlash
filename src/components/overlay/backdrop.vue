<script setup lang="ts">
import type { CloseReason, Layer } from '@/stores/overlay-stack'
import { useOverlayStore } from '@/stores/overlay-stack'

type OverlayBackdropProps = {
  requestClose: (layer: Layer, reason: CloseReason) => void
}

const { requestClose } = defineProps<OverlayBackdropProps>()

const store = useOverlayStore()

function onClick() {
  if (store.top_modal) requestClose(store.top_modal, 'outside')
}
</script>

<template>
  <transition
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    enter-active-class="transition-[opacity] ease-in-out duration-100"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
    leave-active-class="transition-[opacity] ease-in-out duration-100"
  >
    <div
      v-if="store.top_modal"
      data-testid="overlay-backdrop"
      class="pointer-events-auto fixed inset-0 bg-black/10 tier-full:backdrop-blur-4"
      @click="onClick"
    ></div>
  </transition>
</template>
