<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import FaceOverlay from './face-overlay.vue'
import { useElementBinding, useEventListener } from '@/composables/ui'
import type { CardImageEdit } from '@/composables/card'

type CoverImageLayerProps = {
  edit: CardImageEdit
  /** Card root element — drag events are listened for across the whole cover face, not just this layer's own overlays. */
  root: HTMLElement | null
}

const { edit, root } = defineProps<CoverImageLayerProps>()

const { t } = useI18n()

useEventListener(() => root, 'dragenter', edit.onDragEnter)
useEventListener(() => root, 'dragleave', edit.onDragLeave)
useEventListener(() => root, 'dragover', edit.onDragOver)
useEventListener(() => root, 'drop', edit.onDrop)
useElementBinding(() => root, bindRoot)

function bindRoot(el: HTMLElement) {
  edit.root.value = el

  return () => (edit.root.value = null)
}
</script>

<template>
  <input
    :ref="edit.file_input"
    type="file"
    :accept="edit.accept"
    class="sr-only"
    @click.stop
    @change="edit.onFileChange"
  />

  <ui-button
    v-if="!edit.has_image.value && !edit.dragging.value && !edit.error_message.value"
    data-testid="cover-image-layer__add"
    icon-only
    icon-left="add-image"
    neutral
    size="xl"
    class="absolute! top-0 right-0 z-20"
    @click.stop="edit.openPicker"
  >
    {{ t('deck.settings-modal.cover.add-image') }}
  </ui-button>

  <template v-if="edit.has_image.value && !edit.dragging.value && !edit.error_message.value">
    <ui-button
      data-testid="cover-image-layer__replace"
      icon-only
      icon-left="add-image"
      neutral
      size="xl"
      class="absolute! top-0 left-0 z-20"
      @click.stop="edit.openPicker"
    >
      {{ t('deck.settings-modal.cover.replace-image') }}
    </ui-button>

    <ui-button
      data-testid="cover-image-layer__remove"
      icon-only
      icon-left="remove-image"
      data-palette="danger"
      size="xl"
      class="absolute! top-0 right-0 z-20"
      @click.stop="edit.onRemove"
    >
      {{ t('deck.settings-modal.cover.remove-image') }}
    </ui-button>
  </template>

  <face-overlay
    v-if="edit.dragging.value || edit.error_message.value"
    variant="full"
    :error="edit.error_message.value"
    :heading="t('deck.settings-modal.cover.drop-prompt')"
    @browse="edit.openPicker"
    @dismiss-error="edit.onDismissError"
  />
</template>
