<script setup lang="ts">
import { LEDGE_DRAWING } from './body-drawings'
import { BODY, viewBoxOf, type BoxLook } from './size'

type BoxLedgeProps = {
  look: BoxLook
}

const { look } = defineProps<BoxLedgeProps>()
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
    <path v-if="look !== 'opened'" :d="LEDGE_DRAWING.groove_top" class="fill-(--box-joint)" />
    <path :d="LEDGE_DRAWING.wood" class="fill-(--box-lid)" />
  </svg>
</template>
