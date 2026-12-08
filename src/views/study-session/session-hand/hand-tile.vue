<script setup lang="ts">
import Card from '@/components/card/index.vue'

type HandTileProps = {
  cover?: DeckCover
}

const { cover } = defineProps<HandTileProps>()
</script>

<template>
  <div data-testid="hand-tile" aria-hidden="true" class="w-full">
    <card side="cover" :cover_config="cover" />
  </div>
</template>
