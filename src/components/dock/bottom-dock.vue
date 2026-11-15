<script setup lang="ts">
import { computed } from 'vue'
import DockKey from './dock-key.vue'
import { useBottomChromeCover } from '@/composables/ui/safe-area'
import { dockKeyFadeIn, dockKeyFadeOut } from '@/utils/animations/dock-keys'
import type { DockSlot } from './resolve'

type BottomDockProps = {
  dock_slots: DockSlot[]
}

const { dock_slots } = defineProps<BottomDockProps>()

const { is_covered } = useBottomChromeCover()

const row = computed(() => {
  const mains = dock_slots.filter(isMain)
  const others = dock_slots.filter((dock_slot) => !isMain(dock_slot))
  const middle = Math.ceil(others.length / 2)

  return [...others.slice(0, middle), ...mains, ...others.slice(middle)].map(
    (dock_slot, index) => ({ id: `${dock_slot.kind}-${index}`, dock_slot })
  )
})

function isMain(dock_slot: DockSlot) {
  return dock_slot.kind === 'key' && !!dock_slot.main
}
</script>

<template>
  <div
    data-testid="bottom-dock"
    data-station="float"
    :data-covered="is_covered"
    class="dock-glass pointer-events-auto absolute bottom-(--dock-box-bottom) left-(--dock-box-start) right-(--dock-box-end) mx-(--bottom-dock-edge) rounded-t-6 ring-1 ring-line transform-[translateZ(0)] px-2.5 [--bottom-dock-pb:max(14px,calc(env(safe-area-inset-bottom)+6px))] data-[covered=true]:[--bottom-dock-pb:14px] h-[calc(55px+var(--bottom-dock-pb))] pb-(--bottom-dock-pb)"
  >
    <transition-group
      tag="div"
      data-testid="bottom-dock__row"
      class="relative flex h-full items-center justify-between"
      :css="false"
      @enter="dockKeyFadeIn"
      @leave="dockKeyFadeOut"
    >
      <div v-for="{ id, dock_slot } in row" :key="id" data-testid="bottom-dock__slot">
        <dock-key :dock_slot="dock_slot" />
      </div>
    </transition-group>
  </div>
</template>
