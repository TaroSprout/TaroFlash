<script setup lang="ts">
import { computed } from 'vue'
import candlelight from './candlelight.svg?url'
import farCorner from './far-corner.svg?url'
import pattern from './pattern.svg?url'

type Box = {
  width: number
  height: number
  left?: number
  right?: number
  top?: number
  bottom?: number
}

type ClothSize = {
  covers: { width: number; height: number }
  far_corner: Box
  candlelight: Box
  pattern: Box
}

type ClothProps = {
  width: number
  height: number
}

const { width, height } = defineProps<ClothProps>()

const LARGE_FROM = 600

const LARGE: ClothSize = {
  covers: { width: 1440, height: 1384 },
  far_corner: { width: 783, height: 810, left: 0, bottom: 0 },
  candlelight: { width: 1440, height: 1505, right: -34, top: -34 },
  pattern: { width: 1832, height: 1868, left: -196, top: -484 }
}

const SMALL: ClothSize = {
  covers: { width: 708, height: 945 },
  far_corner: { width: 439, height: 454, left: 0, bottom: 0 },
  candlelight: { width: 807, height: 844, right: -18, top: -19 },
  pattern: { width: 1027, height: 1047, left: -319, top: -102 }
}

const size = computed(() => (width < LARGE_FROM ? SMALL : LARGE))

const growth = computed(() => {
  const { covers } = size.value

  return Math.max(1, width / covers.width, height / covers.height)
})

const layers = computed(() => [
  { name: 'far-corner', src: farCorner, style: grown(size.value.far_corner) },
  { name: 'candlelight', src: candlelight, style: grown(size.value.candlelight) },
  { name: 'pattern', src: pattern, style: grown(size.value.pattern) }
])

function grown(box: Box) {
  const sides = Object.entries(box).map(([side, length]) => [side, `${length * growth.value}px`])

  return Object.fromEntries(sides)
}
</script>

<template>
  <div data-testid="cloth" class="absolute inset-0 overflow-hidden bg-cloth will-change-transform">
    <img
      v-for="{ name, src, style } in layers"
      :key="name"
      :src="src"
      alt=""
      :data-testid="`cloth__${name}`"
      class="absolute max-w-none"
      :style="style"
    />
  </div>
</template>
