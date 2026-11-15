<script setup lang="ts">
import { computed } from 'vue'
import DockKey from './dock-key.vue'
import { dockKeyFadeIn, dockKeyFadeOut } from '@/utils/animations/dock-keys'
import type { DockSlot } from './resolve'

type BottomDockProps = {
  dock_slots: DockSlot[]
}

const { dock_slots } = defineProps<BottomDockProps>()

const row = computed(() =>
  dock_slots.map((dock_slot, index) => ({
    id: `${dock_slot.kind}-${index}`,
    dock_slot,
    is_main: dock_slot.kind === 'key' && !!dock_slot.main
  }))
)
</script>

<template>
  <div
    data-testid="bottom-dock"
    data-station="float"
    class="bottom-dock ui-kit-btn-tokens--lg dock-glass pointer-events-auto absolute bottom-(--dock-box-bottom) left-(--dock-box-start) right-(--dock-box-end) mx-(--bottom-dock-edge) h-(--bottom-dock-height) rounded-(--bottom-dock-radius) ring-1 ring-line transform-[translateZ(0)] px-(--bottom-dock-pad) pt-(--bottom-dock-pad)"
  >
    <transition-group
      tag="div"
      data-testid="bottom-dock__row"
      class="relative flex items-start justify-center gap-(--bottom-dock-gap)"
      :css="false"
      @enter="dockKeyFadeIn"
      @leave="dockKeyFadeOut"
    >
      <div
        v-for="{ id, dock_slot, is_main } in row"
        :key="id"
        data-testid="bottom-dock__slot"
        :class="is_main && 'min-w-0 flex-1 *:*:flex-1'"
      >
        <dock-key :dock_slot="dock_slot" />
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
.bottom-dock {
  --bottom-dock-gap: 10px;
  --bottom-dock-radius: calc(var(--btn-border-radius) + var(--bottom-dock-pad));
}
</style>
