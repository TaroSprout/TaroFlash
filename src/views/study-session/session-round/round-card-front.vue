<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import type { RoundName } from './round-look'

type RoundCardFrontProps = {
  name: RoundName
  numeral: string
  finished: boolean
}

const CORNERS = [
  'top-[calc(34*var(--round-px))] left-[calc(34*var(--round-px))]',
  'top-[calc(34*var(--round-px))] right-[calc(34*var(--round-px))]',
  'bottom-[calc(34*var(--round-px))] left-[calc(34*var(--round-px))]',
  'right-[calc(34*var(--round-px))] bottom-[calc(34*var(--round-px))]'
]

const { name, numeral, finished } = defineProps<RoundCardFrontProps>()

defineSlots<{
  rules?: () => unknown
  window?: () => unknown
}>()

const { t } = useI18n()
</script>

<template>
  <div
    data-testid="round-card__front"
    class="relative size-full rounded-[calc(54*var(--round-px))] bg-(--round-face) font-display [box-shadow:calc(var(--bevel-lg)*var(--round-lift,0))_calc(var(--bevel-lg)*var(--round-lift,0))_0_0_var(--shadow-color)]"
  >
    <slot name="rules"></slot>
    <ui-icon
      v-for="corner in CORNERS"
      :key="corner"
      src="spark"
      aria-hidden="true"
      class="absolute size-[calc(12*var(--round-px))] text-(--round-sparkle)"
      :class="corner"
    />
    <span
      data-testid="round-card__numeral"
      class="absolute inset-x-0 top-[calc(21*var(--round-px))] text-center text-[calc(19*var(--round-px))] leading-[calc(24*var(--round-px))] text-(--round-ink)"
    >
      {{ numeral }}
    </span>
    <slot name="window"></slot>
    <div
      v-if="finished"
      data-testid="round-card__check"
      data-palette="success"
      class="absolute top-[calc(60*var(--round-px))] left-[calc(var(--round-check-x,184)*var(--round-px))] grid size-[calc(38*var(--round-px))] place-items-center rounded-full bg-(--color-accent) text-(--color-on-accent)"
    >
      <ui-icon src="check" class="size-[calc(20*var(--round-px))]" />
    </div>
    <div
      data-testid="round-card__name-row"
      class="absolute inset-x-0 top-[calc(228*var(--round-px))] flex justify-center"
    >
      <span
        data-testid="round-card__name"
        class="rounded-[calc(17*var(--round-px))] bg-(--round-pill) px-[calc(20*var(--round-px))] py-[calc(5*var(--round-px))] text-[calc(19*var(--round-px))] leading-[calc(24*var(--round-px))] text-(--round-on-pill)"
      >
        {{ t(`study-session.round.card-name.${name}`) }}
      </span>
    </div>
  </div>
</template>
