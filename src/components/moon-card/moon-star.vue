<script setup lang="ts">
type MoonStarProps = {
  x: number
  y: number
  size: number
}

const { x, y, size } = defineProps<MoonStarProps>()
</script>

<template>
  <path
    :transform="`translate(${x} ${y}) scale(${size})`"
    d="M.5 0C.56.34.66.44 1 .5.66.56.56.66.5 1 .44.66.34.56 0 .5.34.44.44.34.5 0Z"
  />
</template>
