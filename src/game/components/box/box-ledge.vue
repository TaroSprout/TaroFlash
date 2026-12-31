<script setup lang="ts">
import { computed } from 'vue'
import { FRONT_DRAWINGS } from './body-drawings'
import { BOX_LOOKS, viewBoxOf, type BoxLook } from './looks'

type BoxLedgeProps = {
  look: BoxLook
}

const { look } = defineProps<BoxLedgeProps>()

const ledge = computed(() => FRONT_DRAWINGS[look].ledge)
</script>

<template>
  <svg
    data-testid="box__ledge"
    :viewBox="viewBoxOf(BOX_LOOKS[look].wood)"
    aria-hidden="true"
    class="overflow-visible"
  >
    <path :d="ledge.rim" class="fill-(--box-rim)" />
    <path :d="ledge.groove" class="fill-(--box-joint)" />
    <path :d="ledge.wood" class="fill-(--box-lid)" />
  </svg>
</template>
