<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { MODES, STATIONS, type Mode, type RoleName, type StationName } from './catalog'
import RoleEditor from './role-editor.vue'
import RoleSpecimen from './role-specimen.vue'
import TunerToolbar from './tuner-toolbar.vue'
import { windowLayoutKey } from '@/components/layout-kit/paged-window/layout'
import UiPopover from '@/components/ui-kit/popover.vue'
import OverlayLayer from '@/overlay/layer.vue'
import type { PlacementOption } from '@/overlay/types'
import { emitSfx } from '@/sfx/bus'

type PickedRole = {
  mode: Mode
  station: StationName
  role: RoleName
  rect: DOMRect
  /** The picked region, handed to the popover so a re-click on it never reads as an outside click. */
  el: HTMLElement
}

const layout = inject(windowLayoutKey, undefined)

const picked = ref<PickedRole | null>(null)

const PLACEMENT: PlacementOption = {
  anchor: () => picked.value?.rect,
  side: 'right'
}

const columns = computed(() => (layout?.value === 'phone' ? 'grid-cols-2' : 'grid-cols-4'))

function activeRole(mode: Mode, station: StationName): RoleName | null {
  const open = picked.value
  return open && open.mode === mode && open.station === station ? open.role : null
}

// Every path out of the editor lands here, so the close sound is emitted once, in the one place the
// popover actually shuts — an outside click, a re-click on the open region, or Esc.
function onClose() {
  if (picked.value) emitSfx('ui.press')
  picked.value = null
}

function pickedEl() {
  return picked.value?.el
}

function passesThrough(target: Element) {
  return !!picked.value?.el.contains(target)
}

function onPick(mode: Mode, station: StationName, role: RoleName, el: HTMLElement) {
  if (picked.value?.el === el) return onClose()

  emitSfx('ui.press')
  picked.value = { mode, station, role, rect: el.getBoundingClientRect(), el }
}
</script>

<template>
  <div data-testid="roles-page" class="flex flex-col gap-4">
    <tuner-toolbar />

    <div data-testid="roles-page__grid" class="grid gap-3 pb-6" :class="columns">
      <template v-for="mode in MODES" :key="mode">
        <role-specimen
          v-for="station in STATIONS"
          :key="`${mode}-${station}`"
          :mode="mode"
          :station="station"
          :active_role="activeRole(mode, station)"
          @pick="(role, el) => onPick(mode, station, role, el)"
        />
      </template>
    </div>

    <overlay-layer
      :open="!!picked"
      weight="light"
      :placement="PLACEMENT"
      :opener="pickedEl"
      :passes-through="passesThrough"
      @close="onClose"
    >
      <ui-popover :use_arrow="false" shadow>
        <role-editor
          v-if="picked"
          :mode="picked.mode"
          :station="picked.station"
          :role="picked.role"
        />
      </ui-popover>
    </overlay-layer>
  </div>
</template>
