<script setup lang="ts">
import { computed } from 'vue'
import DockKey from './dock-key.vue'
import BackKey from './back-key.vue'
import { dockKeyFadeIn, dockKeyFadeOut } from '@/utils/animations/dock-keys'
import type { DockSlot } from './resolve'

type SideDockProps = {
  back_key: boolean
  top: DockSlot[]
  foot: DockSlot[]
}

const { back_key, top, foot } = defineProps<SideDockProps>()

const top_group = computed(() => keyed(top))
const foot_group = computed(() => keyed(foot))

function keyed(group: DockSlot[]) {
  return group.map((dock_slot, index) => ({ id: `${dock_slot.kind}-${index}`, dock_slot }))
}
</script>

<template>
  <div
    data-testid="side-dock"
    class="ui-kit-btn-tokens--xl absolute top-(--dock-box-top) bottom-(--dock-box-bottom) right-(--dock-box-end) w-(--dock-lane-width) transition-[top,bottom] duration-(--dock-move)"
  >
    <div
      data-testid="side-dock__rail"
      class="dock-lane-glass pointer-events-auto absolute inset-y-0 left-(--dock-axis) -translate-x-1/2 w-max px-4 rounded-(--btn-border-radius) flex flex-col items-center justify-between pt-4 pb-[max(--spacing(4),env(safe-area-inset-bottom))] transition-[left] duration-(--dock-move)"
    >
      <transition-group
        tag="div"
        data-testid="side-dock__top"
        class="relative flex flex-col items-center gap-3"
        :css="false"
        @enter="dockKeyFadeIn"
        @leave="dockKeyFadeOut"
      >
        <div v-if="back_key" key="back-key" data-testid="side-dock__back-key">
          <back-key look="solid" />
        </div>
        <div v-for="{ id, dock_slot } in top_group" :key="id" data-testid="side-dock__slot">
          <dock-key :dock_slot="dock_slot" vertical />
        </div>
      </transition-group>

      <transition-group
        tag="div"
        data-testid="side-dock__foot"
        class="relative flex flex-col items-center gap-3"
        :css="false"
        @enter="dockKeyFadeIn"
        @leave="dockKeyFadeOut"
      >
        <div v-for="{ id, dock_slot } in foot_group" :key="id" data-testid="side-dock__slot">
          <dock-key :dock_slot="dock_slot" vertical />
        </div>
      </transition-group>
    </div>
  </div>
</template>
