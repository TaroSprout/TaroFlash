<script setup lang="ts">
import UiButton from '@/components/ui-kit/button/index.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { openModal } from '@/overlay'

type StudyButtonProps = {
  deck: Deck
  disabled?: boolean
}

const { deck, disabled = false } = defineProps<StudyButtonProps>()

const { t } = useI18n()

const has_cards = computed(() => (deck.card_count ?? 0) > 0)
const is_disabled = computed(() => disabled || deck.is_locked === true || !has_cards.value)

function onStudyClicked() {
  openModal('study-session', { deck_ids: [deck.id] })
}
</script>

<template>
  <ui-button
    data-testid="overview-panel__study-button"
    data-palette="brand"
    full-width
    size="xl"
    :sfx="{ tap_pre: 'dialog.open' }"
    :disabled="is_disabled"
    @press="onStudyClicked"
  >
    <div class="text-(--color-on-accent)">
      {{ t('deck-view.hero.study') }}
    </div>
  </ui-button>
</template>
