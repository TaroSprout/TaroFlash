<script setup lang="ts">
import HandAndEye from './hand-and-eye.vue'
import { BOTTOM_CORNERS, LID_DRAWING, THUMB_NOTCH, TOP_CORNERS } from './lid-drawings'
import { viewBoxOf } from './looks'
</script>

<template>
  <svg v-bind="LID_DRAWING.bounds" :viewBox="viewBoxOf(LID_DRAWING.bounds)" class="overflow-hidden">
    <path :d="LID_DRAWING.grain" class="fill-(--box-grain)" />
    <g class="fill-box-ink">
      <path :d="LID_DRAWING.frame_edges" />
      <path :d="TOP_CORNERS" :transform="LID_DRAWING.top_transform" />
      <path :d="BOTTOM_CORNERS" :transform="LID_DRAWING.bottom_transform" />
    </g>
    <hand-and-eye :transform="LID_DRAWING.picture_transform" />
    <g :transform="LID_DRAWING.bottom_transform">
      <path :d="THUMB_NOTCH.upper" class="fill-(--box-inside)" />
      <path :d="THUMB_NOTCH.lower" class="fill-(--box-joint)" />
    </g>
  </svg>
</template>
