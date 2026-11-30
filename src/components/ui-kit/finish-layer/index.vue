<script setup lang="ts">
import type { FinishName } from '@/utils/finish'
import UiFinishFace from './face.vue'

export type { FinishName } from '@/utils/finish'

type FinishLayerProps = {
  finish: FinishName
  sweep?: boolean
  hover?: boolean
}

const { finish, sweep = false, hover = true } = defineProps<FinishLayerProps>()

const slots = defineSlots<{
  default?: () => unknown
  ground?: () => unknown
}>()
</script>

<template>
  <ui-finish-face :key="finish" :finish="finish" :sweep="sweep" :hover="hover">
    <template v-if="slots.ground" #ground>
      <slot name="ground" />
    </template>

    <slot />
  </ui-finish-face>
</template>
