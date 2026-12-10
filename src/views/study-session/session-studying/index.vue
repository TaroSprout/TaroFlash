<script setup lang="ts">
import CardStage from './card/card-stage.vue'
import StudyCardScore from './study-card-score.vue'
import StudyLoadout from './study-loadout.vue'
import { ref, useTemplateRef } from 'vue'
import { useStudySessionContext } from '../composables/study-session-context'
import { useCardScoreMotion } from '../composables/use-card-score-motion'

const { view } = useStudySessionContext()
const { active_card } = view

const label = useTemplateRef<InstanceType<typeof StudyCardScore>>('label')
const loadout = useTemplateRef<InstanceType<typeof StudyLoadout>>('loadout')
const held_card_id = ref<number | null>(null)

const { shown, visible } = useCardScoreMotion(
  {
    points: () => label.value?.points(),
    fortune: () => label.value?.fortune(),
    cards: () => loadout.value?.cards() ?? [],
    floaters: () => loadout.value?.floaters() ?? []
  },
  () => held_card_id.value
)

function hold() {
  held_card_id.value = active_card.value?.id ?? null
}

function release() {
  held_card_id.value = null
}
</script>

<template>
  <div
    data-testid="session-flashcard"
    class="grid h-full w-full grid-rows-[minmax(0,1fr)_auto] gap-4 pb-(--dialog-foot-pb)"
  >
    <div data-testid="study-session__main" class="flex min-h-0 w-full items-center justify-center">
      <div data-testid="study-session__card-area" class="relative w-full max-w-117">
        <card-stage class="w-full" @drag-start="hold" @drag-cancel="release" @drag-end="release" />
        <study-card-score
          ref="label"
          class="absolute top-full right-[calc(50%-var(--card-w-full)/2+--spacing(15))] mt-2"
          :shown="shown"
          :visible="visible"
        />
      </div>
    </div>
    <study-loadout ref="loadout" />
  </div>
</template>
