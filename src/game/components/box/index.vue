<script setup lang="ts">
import { computed } from 'vue'
import BoxBack from './box-back.vue'
import BoxFront from './box-front.vue'
import BoxLid from './box-lid.vue'
import BoxTray from './box-tray.vue'
import { BOX_LOOKS, type BoxGroup, type BoxLook } from './looks'
import type { BoxWood } from './woods'

type BoxProps = {
  name: string
  wood: BoxWood
  look: BoxLook
  groups?: readonly BoxGroup[]
  loose?: boolean
}

const { name, wood, look, groups = [], loose = false } = defineProps<BoxProps>()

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
      <box-tray v-if="look === 'opened'" :groups="groups" :loose="loose" />
      <box-lid :look="look" :name="name" />
      <box-front :look="look" class="pointer-events-none absolute inset-0 size-full" />
    </div>
  </div>
</template>
