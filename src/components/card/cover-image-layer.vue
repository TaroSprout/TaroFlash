<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import FaceOverlay from './face-overlay.vue'
import { useEventListener } from '@/composables/ui'
import type { CoverImage } from '@/composables/deck'

type CoverImageLayerProps = {
  cover_image: CoverImage
  /** Card root element — drag events are listened for across the whole cover face, not just this layer's own overlays. */
  root: HTMLElement | null
}

const { cover_image, root } = defineProps<CoverImageLayerProps>()

const { t } = useI18n()

useEventListener(() => root, 'dragenter', cover_image.onDragEnter)
useEventListener(() => root, 'dragleave', cover_image.onDragLeave)
useEventListener(() => root, 'dragover', cover_image.onDragOver)
useEventListener(() => root, 'drop', cover_image.onDrop)
</script>

<template>
  <input
    :ref="cover_image.file_input"
    type="file"
    :accept="cover_image.accept"
    class="sr-only"
    @click.stop
    @change="cover_image.onFileChange"
  />

  <ui-button
    v-if="
      !cover_image.has_image.value &&
      !cover_image.dragging.value &&
      !cover_image.error_message.value
    "
    data-testid="cover-image-layer__add"
    icon-only
    icon-left="add-image"
    neutral
    size="xl"
    class="absolute! top-0 right-0 z-20"
    @click.stop="cover_image.openPicker"
  >
    {{ t('deck.settings-modal.cover.add-image') }}
  </ui-button>

  <template
    v-if="
      cover_image.has_image.value && !cover_image.dragging.value && !cover_image.error_message.value
    "
  >
    <ui-button
      data-testid="cover-image-layer__replace"
      icon-only
      icon-left="add-image"
      neutral
      size="xl"
      class="absolute! top-0 left-0 z-20"
      @click.stop="cover_image.openPicker"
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
      @click.stop="cover_image.onRemove"
    >
      {{ t('deck.settings-modal.cover.remove-image') }}
    </ui-button>
  </template>

  <face-overlay
    v-if="cover_image.dragging.value || cover_image.error_message.value"
    variant="full"
    :error="cover_image.error_message.value"
    :heading="t('deck.settings-modal.cover.drop-prompt')"
    @browse="cover_image.openPicker"
    @dismiss-error="cover_image.onDismissError"
  />
</template>
