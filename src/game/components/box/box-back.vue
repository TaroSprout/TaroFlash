<script setup lang="ts">
import { computed } from 'vue'
import { BACK_DRAWINGS } from './body-drawings'
import { LID_NUDGE, LID_SHIFT } from './lid-slide'
import { BOX_LOOKS, viewBoxOf, type BoxLook } from './looks'

type BoxBackProps = {
  look: BoxLook
}

const { look } = defineProps<BoxBackProps>()

const drawing = computed(() => BACK_DRAWINGS[look])
</script>

<template>
  <svg
    data-testid="box__back"
    :viewBox="viewBoxOf(BOX_LOOKS[look].wood)"
    aria-hidden="true"
    class="overflow-visible"
  >
    <path data-testid="box__shadow" :d="drawing.shadow" class="fill-box-shadow" />
    <path :d="drawing.rim" class="fill-(--box-rim)" />
    <g v-if="drawing.tray">
      <path :d="drawing.tray.inside" class="fill-(--box-inside)" />
      <path
        v-for="card in drawing.tray.cards"
        :key="card"
        data-testid="box__card"
        :d="card"
        stroke-width="0.69"
        stroke-linejoin="round"
        class="fill-box-card stroke-box-card-edge"
      />
      <path
        :d="drawing.tray.sides"
        stroke-width="1.39"
        stroke-linecap="round"
        stroke-opacity="0.7"
        class="stroke-(--box-inside)"
      />
      <path
        :d="drawing.tray.lid_shade"
        :style="LID_SHIFT"
        class="fill-box-lid-shade"
        :class="LID_NUDGE"
      />
    </g>
    <g v-if="drawing.well">
      <path :d="drawing.well.inside" class="fill-(--box-inside)" />
      <path :d="drawing.well.wall" class="fill-(--box-joint)" />
      <path data-testid="box__far-end" :d="drawing.well.far_end" class="fill-(--box-end)" />
    </g>
  </svg>
</template>
