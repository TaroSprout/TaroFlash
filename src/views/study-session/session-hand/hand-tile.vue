<script setup lang="ts">
import { CardCover } from '@/components/card'

type HandTileProps = {
  cover?: DeckCover
}

const { cover } = defineProps<HandTileProps>()
</script>

<template>
  <div
    data-testid="hand-tile"
    aria-hidden="true"
    class="aspect-188/215 w-full [--face-border-width:0px] [--face-radius:var(--radius-10)]"
  >
    <card-cover :cover="cover" />
  </div>
</template>
