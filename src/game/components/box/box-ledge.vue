<script setup lang="ts">
import { LEDGE_DRAWING } from './body-drawings'
import { GROOVE_TOP_FADE } from './lid-slide'
import { BODY, viewBoxOf } from './size'
</script>

<template>
  <svg
    data-testid="box__ledge"
    :viewBox="viewBoxOf(BODY)"
    aria-hidden="true"
    class="overflow-visible"
  >
    <path :d="LEDGE_DRAWING.rim" class="fill-(--box-rim)" />
    <path :d="LEDGE_DRAWING.groove" class="fill-(--box-joint)" />
    <path :d="LEDGE_DRAWING.groove_top" :style="GROOVE_TOP_FADE" class="fill-(--box-joint)" />
    <path :d="LEDGE_DRAWING.wood" class="fill-(--box-lid)" />
  </svg>
</template>
