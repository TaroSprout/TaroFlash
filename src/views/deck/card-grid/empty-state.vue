<script setup lang="ts">
import CardGridSkeleton from './skeleton.vue'
import UiDropdownButton, {
  type DropdownOption
} from '@/components/ui-kit/dropdown-button/index.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { computed, inject, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useColumnWidth } from '@/composables/ui'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import type { CardGridSize } from '@/composables/card'
import { useEditorSurface } from '@/views/deck/composables'

type EmptyStateProps = {
  icon?: string
  message?: string
  /** Off for a surface where the member is already part-way through adding cards, so there is nothing to invite. */
  show_button?: boolean
  /** Size of the backdrop cards; left unset they follow the viewport, as the deck's own empty deck does. */
  size?: CardGridSize
}

const { icon = 'card-deck', message, show_button = true, size } = defineProps<EmptyStateProps>()

const { t } = useI18n()

const surface = useEditorSurface()
const shell = inject(deckViewShellKey, null)

const root = useTemplateRef<HTMLElement>('root')
const is_roomy = useColumnWidth(root, 'content').atLeast('--column-content-sm')

const skeleton_size = computed<CardGridSize>(() => size ?? (is_roomy.value ? 'md' : 'base'))

// Mirrors the deck menu's own import entry, so the empty deck can reach
// import without first forcing a hand-created card.
const create_button_options = computed<DropdownOption[]>(() => [
  { label: t('deck-view.actions.import-cards'), value: 'import', icon: 'card-place' }
])

function onCreateButtonSelect(option: DropdownOption) {
  if (option.value === 'import') shell?.setMode('import')
}
</script>

<template>
  <div
    ref="root"
    data-testid="card-grid-empty"
    class="relative w-full flex justify-center desktop:flex-1"
  >
    <card-grid-skeleton
      aria-hidden="true"
      :shimmer="false"
      :size="skeleton_size"
      :count="24"
      class="absolute inset-0"
    />

    <div
      data-testid="card-grid-empty__overlay"
      class="relative flex items-center justify-center pointer-events-none pt-18 pb-48 desktop:absolute desktop:inset-0 desktop:py-0"
    >
      <div
        data-testid="card-grid-empty__content"
        class="flex flex-col items-center gap-4 pointer-events-auto text-ink"
      >
        <ui-icon :src="icon" class="w-16 h-16" />

        <p data-testid="card-grid-empty__message" class="text-2xl text-center">
          {{ message ?? t('deck-view.empty-state.heading') }}
        </p>

        <ui-dropdown-button
          v-if="show_button"
          data-testid="card-grid-empty__create-button"
          data-palette="brand"
          icon-left="card-add"
          :options="create_button_options"
          @click="surface.openNewCard"
          @select="onCreateButtonSelect"
        >
          {{ t('deck-view.empty-state.create-button') }}
        </ui-dropdown-button>
      </div>
    </div>
  </div>
</template>
