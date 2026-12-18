<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import FaceOverlay from './face-overlay.vue'
import ImageDropzone from './image-dropzone.vue'
import type { CardImageEdit } from '@/composables/card'
import { playButtonTap } from '@/utils/animations/button-tap'
import { useMatchMedia } from '@/platform/media-query'
import { useElementBinding, useEventListener } from '@/composables/ui'

type FaceImageLayerProps = {
  edit: CardImageEdit
  dropzone_mode: 'corners' | 'region'
  region_dropzone: boolean
  /** Card root element — drag/hover is listened for across the whole card, and the upload composable dismisses lingering errors on outside clicks. */
  root: HTMLElement | null
  disabled?: boolean
}

const {
  edit,
  dropzone_mode,
  region_dropzone,
  root,
  disabled = false
} = defineProps<FaceImageLayerProps>()

const { t } = useI18n()

const addIcon = useTemplateRef<HTMLElement>('addIcon')

/** True on touch, where hover can't reveal the add button — coarse pointers add/replace images through the card menu instead. */
const is_coarse = useMatchMedia('coarse')

useEventListener(() => root, 'dragenter', edit.onDragEnter)
useEventListener(() => root, 'dragleave', edit.onDragLeave)
useEventListener(() => root, 'dragover', edit.onDragOver)
useEventListener(() => root, 'drop', edit.onDrop)
useEventListener(() => root, 'pointerenter', onRootPointerEnter)
useEventListener(() => root, 'pointerleave', onRootPointerLeave)
useElementBinding(() => root, bindRoot)

function bindRoot(el: HTMLElement) {
  edit.root.value = el

  return () => (edit.root.value = null)
}

/** Skips card-wide hover in region mode — the dropzone reports image-region hover instead. */
function onRootPointerEnter() {
  if (!region_dropzone) edit.onPointerEnter()
}

function onRootPointerLeave() {
  if (!region_dropzone) edit.onPointerLeave()
}

function onAddClick() {
  if (addIcon.value) playButtonTap(addIcon.value, { yoyo: true, duration: 0.35 })
  edit.openPicker()
}
</script>

<template>
  <input
    :ref="edit.file_input"
    type="file"
    :accept="edit.accept"
    class="sr-only"
    @change="edit.onFileChange"
  />

  <div
    v-if="edit.pending.value"
    data-testid="face-image-layer__loading"
    class="absolute inset-0 z-30 flex items-center justify-center rounded-(--face-radius) bg-(--color-card)/70"
  >
    <ui-icon src="loading-dots" class="size-12 text-ink-muted" />
  </div>

  <ui-tooltip
    v-if="
      !edit.has_image.value &&
      edit.can_upload.value &&
      !disabled &&
      !edit.dragging.value &&
      !is_coarse
    "
    element="button"
    type="button"
    :text="t('card.image-editor.upload-image-button')"
    position="top"
    :gap="4"
    data-testid="face-image-layer__add"
    :aria-label="t('card.image-editor.upload-image-button')"
    class="absolute! top-(--face-padding) right-(--face-padding) z-20 cursor-pointer text-ink-muted transition-[color,opacity] duration-150 hover:text-(--color-accent)"
    :class="edit.hovered.value ? 'opacity-100' : 'opacity-0'"
    v-sfx="{ hover: 'ui.hover' }"
    @click.stop="onAddClick"
  >
    <span ref="addIcon" class="inline-flex">
      <ui-icon src="add-image" class="size-7" />
    </span>
  </ui-tooltip>

  <face-overlay
    v-if="
      !edit.has_image.value &&
      (edit.error_message.value || (edit.can_upload.value && edit.dragging.value))
    "
    variant="full"
    :error="edit.error_message.value"
    @browse="edit.openPicker"
    @dismiss-error="edit.onDismissError"
  />

  <image-dropzone
    v-if="edit.has_image.value && !disabled && dropzone_mode === 'corners'"
    mode="corners"
    :active="edit.active.value"
    :disabled="disabled"
    :error="edit.error_message.value"
    :remove_label="t('card.image-editor.remove-image-button')"
    :replace_label="t('card.image-editor.replace-image-button')"
    @browse="edit.openPicker"
    @remove="edit.onRemove"
    @dismiss-error="edit.onDismissError"
  />
</template>
