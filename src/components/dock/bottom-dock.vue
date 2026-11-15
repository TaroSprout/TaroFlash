<script setup lang="ts">
import { computed } from 'vue'
import DockKey from './dock-key.vue'
import { dockKeyFadeIn, dockKeyFadeOut } from '@/utils/animations/dock-keys'
import type { DockSlot } from './resolve'

type BottomDockProps = {
  dock_slots: DockSlot[]
}

const { dock_slots } = defineProps<BottomDockProps>()

const row = computed(() => keyed(dock_slots))

function keyed(slots: DockSlot[]) {
  const seen = new Map<string, number>()

  return slots.map((dock_slot) => {
    const identity = slotIdentity(dock_slot)
    const occurrence = seen.get(identity) ?? 0
    seen.set(identity, occurrence + 1)

    return {
      id: occurrence ? `${identity}#${occurrence}` : identity,
      dock_slot,
      is_main: dock_slot.kind === 'key' && !!dock_slot.main
    }
  })
}

function slotIdentity(dock_slot: DockSlot) {
  if (dock_slot.kind !== 'key') return dock_slot.kind

  const { key } = dock_slot
  const target = 'popover' in key ? `popover:${key.popover}` : `press:${key.label}:${key.icon}`

  return `key:${target}`
}
</script>

<template>
  <div
    data-testid="bottom-dock"
    data-station="float"
    class="bottom-dock ui-kit-btn-tokens--lg dock-glass pointer-events-auto absolute bottom-(--dock-box-bottom) left-(--dock-box-start) right-(--dock-box-end) data-[dock-box=previous]:bottom-(--dock-prev-box-bottom) data-[dock-box=previous]:left-(--dock-prev-box-start) data-[dock-box=previous]:right-(--dock-prev-box-end) mx-(--bottom-dock-edge) mb-(--bottom-dock-edge) h-(--bottom-dock-height) rounded-(--bottom-dock-radius) ring-1 ring-line transform-[translateZ(0)] px-(--bottom-dock-pad) pt-(--bottom-dock-pad)"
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

.bottom-dock[data-dock-box='previous'] {
  height: var(--bottom-dock-prev-height);
}
</style>
