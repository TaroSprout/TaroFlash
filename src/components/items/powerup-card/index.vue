<script setup lang="ts">
import { computed, type Component } from 'vue'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'
import PowerupHorizon from './horizon.vue'
import PowerupVerticalMirror from './vertical-mirror.vue'
import PowerupConcentricRings from './concentric-rings.vue'
import PowerupCroppedDisc from './cropped-disc.vue'
import PowerupChevronField from './chevron-field.vue'
import PowerupZigzag from './zigzag.vue'
import PowerupThrowArc from './throw-arc.vue'
import PowerupWave from './wave.vue'
import type { PowerupDivision, PowerupPalette } from './types'

type PowerupCardProps = {
  division: PowerupDivision
  palette: PowerupPalette
  icon: string
}

const { division, palette, icon } = defineProps<PowerupCardProps>()

const DIVISION_COMPONENTS: Record<PowerupDivision, Component> = {
  horizon: PowerupHorizon,
  'vertical-mirror': PowerupVerticalMirror,
  'concentric-rings': PowerupConcentricRings,
  'cropped-disc': PowerupCroppedDisc,
  'chevron-field': PowerupChevronField,
  zigzag: PowerupZigzag,
  'throw-arc': PowerupThrowArc,
  wave: PowerupWave
}

const division_component = computed(() => DIVISION_COMPONENTS[division])
</script>

<template>
  <ui-card-frame>
    <div
      data-testid="powerup-card"
      aria-hidden="true"
      :data-ink="palette"
      :data-division="division"
      class="powerup-card size-full rotate-(--card-tilt) rounded-(--face-radius) bg-white p-(--face-border-width) dark:bg-grey-900"
    >
      <div
        data-testid="powerup-card__panel"
        class="powerup-card__panel relative size-full overflow-hidden rounded-[calc(var(--face-radius)-var(--face-border-width))] bg-(--pu-base)"
      >
        <component :is="division_component" :icon="icon" />
      </div>
    </div>
  </ui-card-frame>
</template>

<style scoped>
.powerup-card[data-ink='blue'] {
  --pu-base: var(--color-blue-500);
  --pu-deep: var(--color-blue-650);
}

.powerup-card[data-ink='purple'] {
  --pu-base: var(--color-purple-500);
  --pu-deep: var(--color-purple-700);
}

.powerup-card[data-ink='pink'] {
  --pu-base: var(--color-pink-500);
  --pu-deep: var(--color-pink-700);
}

.powerup-card[data-ink='green'] {
  --pu-base: var(--color-green-500);
  --pu-deep: var(--color-green-800);
}

.powerup-card[data-ink='teal'] {
  --pu-base: var(--color-teal-500);
  --pu-deep: var(--color-teal-700);
}

.powerup-card[data-ink='orange'] {
  --pu-base: var(--color-orange-700);
  --pu-deep: var(--color-orange-800);
}

.powerup-card[data-ink='red'] {
  --pu-base: var(--color-red-500);
  --pu-deep: var(--color-red-700);
}

.powerup-card {
  --card-shadow-x: calc(var(--card-shadow-depth, 0px) * (1 - var(--card-lean-x, 0)));
  --card-shadow-y: calc(var(--card-shadow-depth, 0px) * (1 - var(--card-lean-y, 0)));
  box-shadow: var(--card-shadow-x) var(--card-shadow-y) 0 0 var(--shadow-color);
}

.powerup-card__panel {
  container-type: inline-size;
}
</style>
