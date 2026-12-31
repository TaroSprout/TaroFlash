<script setup lang="ts">
import { computed } from 'vue'
import HandAndEye from './hand-and-eye.vue'
import { BOTTOM_CORNERS, LID_DRAWINGS, THUMB_NOTCH, TOP_CORNERS } from './lid-drawings'
import { BOX_LOOKS, viewBoxOf, type BoxLook } from './looks'

type LidArtProps = {
  look: BoxLook
}

const { look } = defineProps<LidArtProps>()

const bounds = computed(() => BOX_LOOKS[look].lid)
const drawing = computed(() => LID_DRAWINGS[look])
</script>

<template>
  <svg v-bind="bounds" :viewBox="viewBoxOf(bounds)" class="overflow-hidden">
    <path :d="drawing.grain" class="fill-(--box-grain)" />
    <g class="fill-box-ink">
      <path :d="drawing.frame_edges" />
      <path :d="TOP_CORNERS" :transform="drawing.top_transform" />
      <path :d="BOTTOM_CORNERS" :transform="drawing.bottom_transform" />
    </g>
    <hand-and-eye :transform="drawing.picture_transform" />
    <g :transform="drawing.bottom_transform">
      <path :d="THUMB_NOTCH.upper" class="fill-(--box-inside)" />
      <path :d="THUMB_NOTCH.lower" class="fill-(--box-joint)" />
    </g>
  </svg>
</template>
