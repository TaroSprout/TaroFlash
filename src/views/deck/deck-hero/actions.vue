<script setup lang="ts">
import StudyButton from './study-button.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import { useCardEditMenu, useEditorSurface } from '@/views/deck/composables'
import { useLayoutContext } from '@/layout-context'

type ActionsProps = {
  deck: Deck
  isSelecting?: boolean
}

const { deck, isSelecting = false } = defineProps<ActionsProps>()

const { t } = useI18n()
const menu = useCardEditMenu()
const surface = useEditorSurface()
const { answer } = useLayoutContext()

const is_active_mode = computed(() => menu.is_editing.value || menu.is_rearranging.value)

const shows_edit_key = computed(
  () => answer.value?.layout_mode === 'bottom-dock' && !is_active_mode.value
)
</script>

<template>
  <div data-testid="deck-hero__actions" class="flex w-full flex-row items-center gap-2">
    <div data-testid="deck-hero__study-action" class="min-w-0 flex-1">
      <study-button :deck="deck" :disabled="isSelecting" />
    </div>

    <div v-if="shows_edit_key" data-testid="deck-hero__edit-key" class="shrink-0">
      <ui-button
        data-testid="deck-hero__edit-button"
        icon-left="edit"
        icon-only
        size="xl"
        :disabled="isSelecting"
        @press="surface.startEditing()"
      >
        {{ t('deck-view.actions.edit-cards') }}
      </ui-button>
    </div>
  </div>
</template>
