<script setup lang="ts">
import { FRONT_DRAWING } from './body-drawings'
import { BODY, viewBoxOf } from './size'
</script>

<template>
  <svg
    data-testid="box__front"
    :viewBox="viewBoxOf(BODY)"
    aria-hidden="true"
    class="overflow-visible"
  >
    <path :d="FRONT_DRAWING.face" class="fill-(--box-front)" />
    <path
      :d="FRONT_DRAWING.grain"
      stroke-width="1.48"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-opacity="0.55"
      class="stroke-(--box-joint)"
    />
    <path :d="FRONT_DRAWING.joints" class="fill-(--box-joint)" />
  </svg>
</template>
