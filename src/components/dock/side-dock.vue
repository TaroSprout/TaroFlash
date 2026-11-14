<script setup lang="ts">
import { computed } from 'vue'
import DockKey from './dock-key.vue'
import BackKey from './back-key.vue'
import { dockKeyFadeIn, dockKeyFadeOut } from '@/utils/animations/dock-keys'
import { useLayoutContext, type StatusChip } from '@/layout-context/context'
import type { DockSlot } from './resolve'

type SideDockProps = {
  back_key: boolean
  top: DockSlot[]
  foot: DockSlot[]
}

const STATUS_CHIP_MOVE_FALLBACK_S = 0.5

const { back_key, top, foot } = defineProps<SideDockProps>()

const { status_chip } = useLayoutContext()

const chip_style = computed(() => {
  const chip = status_chip.value
  const move = `${chip?.duration ?? STATUS_CHIP_MOVE_FALLBACK_S}s`

  if (!chip) return { '--status-chip-move': move }

  const middle = chip.x + chip.width / 2
  const shift = `calc(${middle}px - 100vw + env(safe-area-inset-right) / 2)`

  if (isAtLaneFoot(chip)) {
    return {
      '--status-chip-move': move,
      '--status-chip-shift': shift,
      '--status-chip-bottom': `max(0px, 100dvh - ${chip.y}px)`
    }
  }

  return {
    '--status-chip-move': move,
    '--status-chip-shift': shift,
    '--status-chip-top': `max(0px, ${chip.y + chip.height}px - var(--header-height))`
  }
})

const top_group = computed(() => keyed(top))
const foot_group = computed(() => keyed(foot))

function isAtLaneFoot(chip: StatusChip) {
  return chip.y + chip.height / 2 > window.innerHeight / 2
}

function keyed(group: DockSlot[]) {
  return group.map((dock_slot, index) => ({ id: `${dock_slot.kind}-${index}`, dock_slot }))
}
</script>

<template>
  <div
    data-testid="side-dock"
    class="ui-kit-btn-tokens--xl dock-lane-glass pointer-events-auto absolute inset-0 mx-auto w-fit max-w-full px-4 rounded-(--btn-border-radius) flex flex-col items-center justify-between pt-4 pb-[max(--spacing(4),env(safe-area-inset-bottom))] dock-lane-os:top-[var(--status-chip-top,0px)] dock-lane-os:bottom-[var(--status-chip-bottom,0px)] dock-lane-os:translate-x-[var(--status-chip-shift,0px)] dock-lane-os:transition-[top,bottom,translate] dock-lane-os:duration-[var(--status-chip-move)]"
    :style="chip_style"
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
</template>
