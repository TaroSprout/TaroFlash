<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'

const { t } = useI18n()
</script>

<template>
  <ui-card-frame>
    <div
      data-testid="round-card"
      data-palette="red"
      class="relative flex size-full flex-col items-center rounded-14 border-8 border-mat bg-card px-7 pt-3 pb-6 text-ink"
    >
      <div aria-hidden="true" class="absolute inset-2 rounded-10 border-2 border-line"></div>
      <span data-testid="round-card__numeral" class="font-display text-3xl">
        {{ t('study-session.round.card-numeral') }}
      </span>
      <div
        aria-hidden="true"
        class="mt-2 w-full flex-1 rounded-t-full rounded-b-3_5 bg-(--color-accent-muted)"
      ></div>
      <span
        data-testid="round-card__name"
        class="relative mt-4 rounded-5 bg-(--color-accent) px-5.5 py-1.75 font-display text-2xl text-(--color-on-accent)"
      >
        {{ t('study-session.round.card-name') }}
      </span>
    </div>
  </ui-card-frame>
</template>
