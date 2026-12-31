<script setup lang="ts">
import { computed } from 'vue'
import { useMotionStore } from '@/stores/motion'
import { flipEnter, flipLeave } from '@/utils/animations/flip'
import { LARGE_CARD } from './card-size'

type Side = 'prompt' | 'answer'

type FlashcardProps = {
  front_text: string
  back_text: string
  side?: Side
}

const { front_text, back_text, side } = defineProps<FlashcardProps>()

const motion = useMotionStore()

const shown_side = computed<Side>((previous) => side ?? previous ?? 'prompt')
const text = computed(() => (shown_side.value === 'prompt' ? front_text : back_text))
const swap_mode = computed(() => (motion.prefers_reduced_motion ? 'default' : 'out-in'))

function onEnter(el: Element, done: () => void) {
  if (motion.prefers_reduced_motion) return done()

  flipEnter(el, 'y', done)
}

function onLeave(el: Element, done: () => void) {
  if (motion.prefers_reduced_motion) return done()

  flipLeave(el, 'y', done)
}
</script>

<template>
  <div
    data-testid="flashcard"
    translate="no"
    class="@container aspect-card"
    :class="{ 'cursor-grab active:cursor-grabbing': side }"
    :style="{ width: `${LARGE_CARD.width}px`, perspective: '600px' }"
  >
    <transition :css="false" :mode="swap_mode" @enter="onEnter" @leave="onLeave">
      <div
        :key="shown_side"
        :data-testid="`flashcard__${shown_side}`"
        class="h-full rounded-[clamp(14px,22cqi,70px)] bg-flashcard p-[6.369cqi] text-flashcard-text"
      >
        <p
          class="flex h-full flex-col justify-center overflow-hidden text-center text-[length:9.554cqi] leading-[1.2] wrap-break-word whitespace-pre-wrap"
        >
          {{ text }}
        </p>
      </div>
    </transition>
  </div>
</template>
