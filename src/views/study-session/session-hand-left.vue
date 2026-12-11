<script setup lang="ts">
import { computed } from 'vue'

type SessionHandLeftProps = {
  left: number
  size: number
}

const RING_RADIUS = 21

const RING_STROKE = 2.5

const { left, size } = defineProps<SessionHandLeftProps>()

const drained = computed(() => (size > 0 ? 1 - left / size : 1))
</script>

<template>
  <div
    data-testid="session-hand-left"
    aria-hidden="true"
    class="relative grid size-12 place-items-center text-ink"
  >
    <svg class="absolute inset-0 size-full -rotate-90" viewBox="0 0 48 48">
      <circle
        data-testid="session-hand-left__ring"
        cx="24"
        cy="24"
        :r="RING_RADIUS"
        fill="none"
        stroke="currentColor"
        :stroke-width="RING_STROKE"
        stroke-linecap="round"
        pathLength="1"
        stroke-dasharray="1"
        :stroke-dashoffset="drained"
        class="transition-[stroke-dashoffset] duration-400 ease-out motion-reduce:transition-none"
      />
    </svg>

    <span
      data-testid="session-hand-left__count"
      class="font-primary text-xl leading-none tabular-nums"
    >
      {{ left }}
    </span>
  </div>
</template>
