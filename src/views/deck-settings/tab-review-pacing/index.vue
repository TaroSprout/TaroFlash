<script setup lang="ts">
import SectionList from '@/components/layout-kit/section-list.vue'
import GeneralSection from './general-section.vue'
import DeckSaveButton from '../deck-save-button.vue'
</script>

<template>
  <section-list
    data-testid="tab-review-pacing"
    class="flex-1 px-(--deck-settings-padding) pb-(--deck-settings-padding)"
  >
    <general-section />
    <deck-save-button class="mt-auto" />
  </section-list>
</template>
