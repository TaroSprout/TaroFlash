<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import type { RoundStop } from './round-path'

type RoundCardProps = {
  kind: RoundStop['kind']
}

const { kind } = defineProps<RoundCardProps>()

const { t } = useI18n()
</script>

<template>
  <ui-card-frame :class="kind === 'current' ? 'rotate-1' : '-rotate-1'">
    <div
      data-testid="round-card"
      :data-kind="kind"
      data-palette="red"
      class="relative flex size-full flex-col items-center rounded-14 bg-card px-11.5 pt-6.5 pb-13 text-ink [box-shadow:calc(var(--bevel-lg)*var(--round-lift,0))_calc(var(--bevel-lg)*var(--round-lift,0))_0_0_var(--shadow-color)]"
    >
      <div aria-hidden="true" class="absolute inset-4 rounded-10 border-2 border-line"></div>
      <span data-testid="round-card__numeral" class="font-display text-2xl">
        {{ t('study-session.round.card-numeral') }}
      </span>
      <div
        aria-hidden="true"
        class="relative mt-2 w-full flex-1 rounded-t-full rounded-b-3_5 bg-(--color-accent-muted)"
      >
        <div
          v-if="kind === 'finished'"
          data-testid="round-card__check"
          data-palette="success"
          class="absolute top-2 right-2 grid size-10 place-items-center rounded-full bg-(--color-accent) text-(--color-on-accent)"
        >
          <ui-icon src="check" class="size-6" />
        </div>
      </div>
      <span
        data-testid="round-card__name"
        class="relative mt-4 rounded-5 bg-(--color-accent) px-5.5 py-1.5 font-display text-2xl text-(--color-on-accent)"
      >
        {{ t('study-session.round.card-name') }}
      </span>
    </div>
  </ui-card-frame>
</template>
