<script setup lang="ts">
import { computed } from 'vue'
import RoundCardFront from './round-card-front.vue'
import type { RoundLook, RoundWindow } from './round-look'

type RoundCardFaceProps = {
  look: Extract<RoundLook, { kind: 'ordinary' }>
  numeral: string
  finished: boolean
  stamping: boolean
}

const WINDOW_SHAPES: Record<RoundWindow, string> = {
  arch: 'left-[calc(40*var(--round-px))] w-[calc(190*var(--round-px))] rounded-t-[calc(95*var(--round-px))] rounded-b-[calc(14*var(--round-px))]',
  porthole: 'left-[calc(53.5*var(--round-px))] w-[calc(163*var(--round-px))] rounded-full',
  leaf: 'left-[calc(40*var(--round-px))] w-[calc(190*var(--round-px))] rounded-tl-[calc(72*var(--round-px))] rounded-tr-[calc(14*var(--round-px))] rounded-br-[calc(72*var(--round-px))] rounded-bl-[calc(14*var(--round-px))]',
  window:
    'left-[calc(40*var(--round-px))] w-[calc(190*var(--round-px))] rounded-[calc(28*var(--round-px))]'
}

const { look, numeral, finished, stamping } = defineProps<RoundCardFaceProps>()

const emit = defineEmits<{
  (e: 'stamped'): void
}>()

const check_shift = computed(() =>
  look.window === 'porthole' ? '[--round-check-x:170.5]' : undefined
)
</script>

<template>
  <round-card-front
    :data-palette="look.palette"
    :data-window="look.window"
    :name="look.name"
    :numeral="numeral"
    :finished="finished"
    :stamping="stamping"
    :class="check_shift"
    @stamped="emit('stamped')"
    class="[--round-face:var(--color-card)] [--round-ink:var(--color-ink)] [--round-on-pill:var(--color-on-accent)] [--round-pill:var(--color-accent)] [--round-rule:var(--color-line)] [--round-sparkle:var(--color-line)]"
  >
    <template #rules>
      <div
        aria-hidden="true"
        class="absolute inset-[calc(15*var(--round-px))] rounded-[calc(40*var(--round-px))] border-[length:calc(1.72*var(--round-px))] border-(--round-rule)"
      ></div>
    </template>
    <template #window>
      <div
        data-testid="round-card__window"
        aria-hidden="true"
        class="absolute top-[calc(52*var(--round-px))] h-[calc(163*var(--round-px))] bg-(--color-accent-muted)"
        :class="WINDOW_SHAPES[look.window]"
      ></div>
    </template>
  </round-card-front>
</template>
