<script setup lang="ts">
import { inject, useTemplateRef, type ComponentPublicInstance } from 'vue'
import DeckAside from './deck-aside.vue'
import { deckEditorKey } from '@/composables/deck'
import { windowLayoutKey } from '@/components/layout-kit/paged-window'
import { PinnedPreview as DeckPinnedPreview } from '@/components/deck'

type DeckRailProps = {
  tucked: boolean
  side: CardSide
  cover_editing: boolean
}

const { tucked, side, cover_editing } = defineProps<DeckRailProps>()

const emit = defineEmits<{
  'update:side': [side: CardSide]
}>()

defineExpose({
  get preview_el() {
    return preview_el.value
  },
  get aside_el() {
    return aside_instance.value?.$el as HTMLElement | undefined
  }
})

const editor = inject(deckEditorKey)!
const layout_mode = inject(windowLayoutKey)

const preview_el = useTemplateRef<HTMLElement>('preview_el')
const aside_instance = useTemplateRef<ComponentPublicInstance>('aside_instance')
</script>

<template>
  <div data-testid="deck-settings__rail" class="flex flex-1 flex-col items-end gap-8 pb-8">
    <div class="pt-6 pr-(--window-px)">
      <div
        ref="preview_el"
        data-testid="deck-settings__pinned-preview"
        :data-tucked="tucked"
        :class="tucked && 'pointer-events-none'"
      >
        <deck-pinned-preview
          :cover="editor.draft.cover_config"
          :card_attributes="editor.draft.card_attributes"
          :side="side"
          :tucked="tucked"
          :front_text="editor.preview_front_text.value"
          :back_text="editor.preview_back_text.value"
          :cover_editing="cover_editing"
          :cover_image="editor.cover_image"
          hover_lift
          @update:side="emit('update:side', $event)"
        />
      </div>
    </div>

    <div data-testid="deck-settings__aside-track" class="flex w-92 flex-1 flex-col overflow-x-clip">
      <deck-aside
        ref="aside_instance"
        data-testid="deck-settings__aside"
        class="flex-1"
        :class="layout_mode === 'tablet' ? 'pr-22' : 'px-8'"
      />
    </div>
  </div>
</template>
