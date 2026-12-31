<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import BoxBack from './box-back.vue'
import BoxFront from './box-front.vue'
import BoxLedge from './box-ledge.vue'
import BoxLid from './box-lid.vue'
import BoxTray from './box-tray.vue'
import { useLidHold } from './lid-hold'
import { useLidSlide } from './lid-slide'
import { BOX_LOOKS, type BoxGroup, type BoxLook } from './looks'
import type { BoxWood } from './woods'

type BoxProps = {
  name: string
  wood: BoxWood
  look: BoxLook
  is_off_centre?: boolean
  groups?: readonly BoxGroup[]
  loose?: boolean
}

const {
  name,
  wood,
  look,
  is_off_centre = false,
  groups = [],
  loose = false
} = defineProps<BoxProps>()

const box = useTemplateRef<HTMLElement>('box')
const { is_held, holdWhileOffCentre } = useLidHold(box, () => is_off_centre)

useLidSlide(box, () => (look === 'closed' || is_off_centre ? 0 : 1))

const size = computed(() => BOX_LOOKS[look].wood)
</script>

<template>
  <div
    ref="box"
    data-testid="box"
    :data-wood="wood"
    :data-lid-held="is_held"
    :class="{ 'group/box cursor-pointer': look !== 'opened' }"
    :style="{ width: `${size.width}px`, height: `${size.height}px` }"
    @pointerenter="holdWhileOffCentre"
  >
    <div data-testid="box__layers" class="relative size-full">
      <box-back :look="look" class="pointer-events-none absolute inset-0 size-full" />
      <box-tray v-if="look === 'opened'" :groups="groups" :loose="loose" />
      <box-ledge :look="look" class="pointer-events-none absolute inset-0 size-full" />
      <box-lid :look="look" :name="name" />
      <box-front :look="look" class="pointer-events-none absolute inset-0 size-full" />
    </div>
  </div>
</template>
