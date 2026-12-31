<script setup lang="ts">
import { LID_NUDGE, LID_SHIFT } from './lid-slide'
import { PEEK_DRAWING } from './peek-drawings'
import { BODY, viewBoxOf } from './size'
</script>

<template>
  <svg
    data-testid="box__peek"
    :viewBox="viewBoxOf(BODY)"
    aria-hidden="true"
    class="overflow-visible"
  >
    <path
      v-for="card in PEEK_DRAWING.cards"
      :key="card"
      data-testid="box__card"
      :d="card"
      stroke-width="0.69"
      stroke-linejoin="round"
      class="fill-box-card stroke-box-card-edge"
    />
    <path
      :d="PEEK_DRAWING.sides"
      stroke-width="1.39"
      stroke-linecap="round"
      stroke-opacity="0.7"
      class="stroke-(--box-inside)"
    />
    <path
      :d="PEEK_DRAWING.lid_shade"
      :style="LID_SHIFT"
      class="fill-box-lid-shade"
      :class="LID_NUDGE"
    />
  </svg>
</template>
