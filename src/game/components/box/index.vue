<script setup lang="ts">
import { computed } from 'vue'
import BoxBack from './box-back.vue'
import BoxFront from './box-front.vue'
import BoxLid from './box-lid.vue'
import { BOX_LOOKS, type BoxLook } from './looks'
import type { BoxWood } from './woods'

type BoxProps = {
  name: string
  wood: BoxWood
  look: BoxLook
}

const { name, wood, look } = defineProps<BoxProps>()

const size = computed(() => BOX_LOOKS[look].wood)
</script>

<template>
  <div
    data-testid="box"
    :data-wood="wood"
    :style="{ width: `${size.width}px`, height: `${size.height}px` }"
  >
    <div data-testid="box__layers" class="relative size-full">
      <box-back :look="look" class="pointer-events-none absolute inset-0 size-full" />
      <box-lid :look="look" :name="name" />
      <box-front :look="look" class="pointer-events-none absolute inset-0 size-full" />
    </div>
  </div>
</template>
