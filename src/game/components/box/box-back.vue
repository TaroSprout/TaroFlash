<script setup lang="ts">
import { BACK_DRAWING } from './body-drawings'
import { BODY, viewBoxOf, type BoxLook } from './size'

type BoxBackProps = {
  look: BoxLook
}

const { look } = defineProps<BoxBackProps>()
</script>

<template>
  <svg
    data-testid="box__back"
    :viewBox="viewBoxOf(BODY)"
    aria-hidden="true"
    class="overflow-visible"
  >
    <path data-testid="box__shadow" :d="BACK_DRAWING.shadow" class="fill-box-shadow" />
    <path
      v-if="look === 'opened'"
      data-testid="box__lid-shadow"
      :d="BACK_DRAWING.lid_shadow"
      class="fill-box-shadow"
    />
    <path :d="BACK_DRAWING.rim" class="fill-(--box-rim)" />
    <path :d="BACK_DRAWING.inside" class="fill-(--box-inside)" />
    <path :d="BACK_DRAWING.wall" class="fill-(--box-joint)" />
    <path data-testid="box__far-end" :d="BACK_DRAWING.far_end" class="fill-(--box-end)" />
  </svg>
</template>
