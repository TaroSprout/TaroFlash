<script setup lang="ts">
import { DeckThumbnail } from '@/components/deck'
import UiButton from '@/components/ui-kit/button/index.vue'
import { useI18n } from 'vue-i18n'
import { openModal } from '@/overlay'

const { deck } = defineProps<{ deck: Deck }>()

const { t } = useI18n()

function onSettingsClicked() {
  openModal('deck-settings', { deck })
}
</script>

<template>
  <deck-thumbnail
    class="relative w-(--card-w-md) side-dock:w-[200px] side-dock:[@media(height<450px)]:w-[128px] side-dock:max-content-2xs:w-[220px]"
    :deck="deck"
    card_count_always_visible
    @press="onSettingsClicked"
  >
    <template #actions>
      <ui-button
        data-testid="deck-hero__settings-button"
        data-palette="blue"
        icon-left="build"
        class="absolute! -top-2.5 -left-2.5 ring-4 ring-raised"
        icon-only
      >
        {{ t('deck.settings-modal.title') }}
      </ui-button>
    </template>
  </deck-thumbnail>
</template>
