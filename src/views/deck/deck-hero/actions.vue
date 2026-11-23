<script setup lang="ts">
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import StudyButton from './study-button.vue'
import SearchBar from '@/views/deck/search-bar.vue'
import PageSettings from '@/views/deck/page-settings.vue'
import { computed, inject, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import {
  cardEditorKey,
  cardSearchKey,
  useCardEditMenu,
  useEditorSurface
} from '@/views/deck/composables'
import { useLayoutContext } from '@/layout-context'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'

type ActionsProps = {
  deck: Deck
  // Selection mode disables the study button and the edit-cards dropdown —
  // neither makes sense while bulk-selecting cards.
  isSelecting?: boolean
}

const { deck, isSelecting = false } = defineProps<ActionsProps>()

const { t } = useI18n()
const menu = useCardEditMenu()
const surface = useEditorSurface()
const edit_action = useTemplateRef<HTMLElement>('edit_action')
const { answer } = useLayoutContext()
const { is_searching } = inject(cardSearchKey)!
const { newCard } = inject(cardEditorKey)!

const is_desktop = computed(() => answer.value?.layout_mode === 'desktop')
const is_bottom_dock = computed(() => answer.value?.layout_mode === 'bottom-dock')

// Either mode turns the button into a yellow "stop …" toggle.
const is_active_mode = computed(() => menu.is_editing.value || menu.is_rearranging.value)

const shows_edit_key = computed(
  () => is_bottom_dock.value && !is_active_mode.value && !is_searching.value
)

const edit_label = computed(() => {
  if (menu.is_editing.value) return t('deck-view.actions.stop-editing')
  if (menu.is_rearranging.value) return t('deck-view.actions.reorder-done')

  return t('deck-view.actions.edit-cards')
})
</script>

<template>
  <div data-testid="deck-hero__actions" class="w-full flex flex-row desktop:flex-col gap-2">
    <div
      v-if="!is_desktop"
      data-testid="deck-hero__mobile-actions"
      class="relative flex w-full flex-row items-center gap-2"
    >
      <search-bar size="xl" fill />

      <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
        <div
          v-if="!is_searching"
          data-testid="deck-hero__mobile-actions-rest"
          class="pointer-events-none absolute inset-0 flex flex-row items-center gap-2"
        >
          <div aria-hidden="true" class="aspect-square h-full"></div>

          <div data-testid="deck-hero__study-action" class="pointer-events-auto min-w-0 flex-1">
            <study-button :deck="deck" :disabled="isSelecting" />
          </div>

          <div
            v-if="shows_edit_key"
            data-testid="deck-hero__edit-key"
            class="pointer-events-auto shrink-0"
          >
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
      </Transition>
    </div>

    <div v-else data-testid="deck-hero__study-action" class="flex-1 min-w-0">
      <study-button :deck="deck" :disabled="isSelecting" />
    </div>

    <div
      v-if="is_desktop"
      ref="edit_action"
      data-testid="deck-hero__edit-action"
      class="shrink-0 desktop:w-full"
    >
      <ui-dropdown-button
        data-testid="overview-panel__settings-button"
        :options="menu.options.value"
        :icon-left="is_active_mode ? 'stop' : 'edit'"
        :data-palette="is_active_mode ? 'yellow' : undefined"
        full-width
        size="xl"
        :disabled="isSelecting"
        @click="menu.primaryAction"
        @select="(option) => menu.onSelect(option, edit_action)"
      >
        {{ edit_label }}
      </ui-dropdown-button>
    </div>

    <div
      v-if="is_desktop"
      data-testid="deck-hero__view-actions"
      class="relative flex w-full flex-row items-center justify-end gap-2"
    >
      <Transition :css="false" @enter="fadeEnter" @leave="fadeLeave">
        <div
          v-if="!is_searching"
          data-testid="deck-hero__view-actions-rest"
          class="pointer-events-none absolute inset-0 flex flex-row items-center gap-2"
        >
          <div data-testid="deck-hero__new-card-action" class="pointer-events-auto min-w-0 flex-1">
            <ui-button
              data-testid="deck-hero__new-card-button"
              neutral
              icon-left="card-add"
              size="lg"
              full-width
              class="whitespace-nowrap"
              @press="newCard"
            >
              {{ t('deck-view.mode-view.new-card') }}
            </ui-button>
          </div>

          <div data-testid="deck-hero__page-settings-action" class="pointer-events-auto shrink-0">
            <page-settings />
          </div>

          <div aria-hidden="true" class="aspect-square h-full"></div>
        </div>
      </Transition>

      <search-bar size="lg" fill />
    </div>
  </div>
</template>
