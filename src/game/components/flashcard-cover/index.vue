<script setup lang="ts">
import { MEDIUM_CARD } from '../card-size'
import { COVER_COLORS, type CoverColor } from './colors'
import lines from './lines.svg?url'

type FlashcardCoverProps = {
  color: CoverColor
}

const { color } = defineProps<FlashcardCoverProps>()
</script>

<template>
  <div
    data-testid="flashcard-cover"
    class="aspect-card rounded-[22%/19.25%] shadow-on-table"
    :style="{ width: `${MEDIUM_CARD.width}px` }"
  >
    <div
      data-testid="flashcard-cover__face"
      class="relative h-full rotate-180 overflow-hidden rounded-[inherit]"
      :class="COVER_COLORS[color]"
    >
      <svg viewBox="0 0 134 153.14" fill="currentColor" class="absolute inset-0 size-full">
        <path
          d="M0 94.95C33.5 79.63 60.3 113.33 93.8 101.07C113.9 93.42 127.3 85.76 134 87.29V153.14H0V94.95Z"
        />
        <path d="M73.7 0C73.7 30.63 107.2 45.94 134 39.82V0H73.7Z" />
      </svg>
      <img
        :src="lines"
        alt=""
        data-testid="flashcard-cover__lines"
        class="pointer-events-none absolute inset-0 size-full"
      />
    </div>
  </div>
</template>
