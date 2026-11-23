<script setup lang="ts">
import UiDivider from '@/components/ui-kit/divider.vue'
import SummaryCard from './summary-card.vue'
import type { StudyCard } from '@/views/study-session/composables/session-engine'

type CategorySectionProps = {
  name: string
  cards: StudyCard[]
  heading?: string
}

const { name, cards, heading } = defineProps<CategorySectionProps>()
</script>

<template>
  <section
    :data-testid="`session-summary__section-${name}`"
    class="flex w-full flex-col items-center gap-4"
  >
    <ui-divider
      v-if="heading"
      :data-testid="`session-summary__section-heading-${name}`"
      :label="heading"
    />

    <div :data-testid="`session-summary__section-cards-${name}`" class="card-grid w-full">
      <summary-card v-for="card in cards" :key="card.id" :card="card" />
    </div>
  </section>
</template>
