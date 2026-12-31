<script setup lang="ts">
import { computed } from 'vue'
import { FRONT_DRAWINGS } from './body-drawings'
import { BOX_LOOKS, viewBoxOf, type BoxLook } from './looks'

type BoxFrontProps = {
  look: BoxLook
}

const { look } = defineProps<BoxFrontProps>()

const drawing = computed(() => FRONT_DRAWINGS[look])
</script>

<template>
  <svg
    data-testid="box__front"
    :viewBox="viewBoxOf(BOX_LOOKS[look].wood)"
    aria-hidden="true"
    class="overflow-visible"
  >
    <g v-if="drawing.ledge">
      <path :d="drawing.ledge.rim" class="fill-(--box-rim)" />
      <path :d="drawing.ledge.groove" class="fill-(--box-joint)" />
      <path :d="drawing.ledge.wood" class="fill-(--box-lid)" />
    </g>
    <path :d="drawing.face" class="fill-(--box-front)" />
    <path
      :d="drawing.grain.d"
      :stroke-width="drawing.grain.width"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-opacity="0.55"
      class="stroke-(--box-joint)"
    />
    <path :d="drawing.joints" class="fill-(--box-joint)" />
  </svg>
</template>
