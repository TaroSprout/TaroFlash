<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import FaceOverlay from './face-overlay.vue'

type ImageDropzoneProps = {
  mode: 'region' | 'corners'
  image?: string
  active?: boolean
  disabled?: boolean
  error?: string
  /** Corner-button tooltips — no default, so each caller passes its own wording and this control stays copy-agnostic. */
  remove_label?: string
  replace_label?: string
}

const {
  mode,
  image,
  active = false,
  disabled = false,
  error,
  remove_label,
  replace_label
} = defineProps<ImageDropzoneProps>()

const emit = defineEmits<{
  (e: 'browse'): void
  (e: 'remove'): void
  (e: 'dismiss-error'): void
}>()

const { t } = useI18n()

/** Corners mode insets controls to face padding to clear the large corner radius; region mode's image is already inset, so the button pokes out past its corner. */
const remove_position = computed(() =>
  mode === 'corners' ? 'top-(--face-padding) right-(--face-padding)' : '-top-2 -right-2'
)
</script>

<template>
  <div
    data-testid="image-dropzone"
    :data-mode="mode"
    :data-active="active || undefined"
    class="image-dropzone"
  >
    <img
      v-if="mode === 'region' && image"
      data-testid="image-dropzone__image"
      :src="image"
      class="image-dropzone__image h-full w-full object-cover"
    />

    <ui-button
      v-if="!disabled"
      data-testid="image-dropzone__remove"
      icon-only
      icon-left="remove-image"
      data-palette="error"
      class="absolute! z-30 transition-opacity duration-150"
      :class="[
        remove_position,
        active ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      ]"
      @click.stop="emit('remove')"
    >
      {{ remove_label }}
    </ui-button>

    <ui-button
      v-if="mode === 'corners' && !disabled"
      data-testid="image-dropzone__replace"
      icon-only
      icon-left="add-image"
      data-palette="brand"
      class="absolute! top-(--face-padding) left-(--face-padding) z-30 transition-opacity duration-150"
      :class="active ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'"
      @click.stop="emit('browse')"
    >
      {{ replace_label }}
    </ui-button>

    <face-overlay
      v-if="(mode === 'region' && !disabled) || error"
      variant="inset"
      :active="active"
      :error="error"
      :heading="t('card.image-editor.replace-heading')"
      @browse="emit('browse')"
      @dismiss-error="emit('dismiss-error')"
    />
  </div>
</template>

<style>
/* Inherit the image region's radius so the image + scrim stay rounded without an
   overflow:hidden wrapper (which would clip the poked-out remove button). */
.image-dropzone[data-mode='region'] {
  position: relative;
  width: 100%;
  height: 100%;

  border-radius: inherit;
}

.image-dropzone__image {
  border-radius: inherit;
}

/* Corners mode overlays the whole face above the text so its controls sit on
   top of a behind-layout image; the backdrop itself stays click-through. */
.image-dropzone[data-mode='corners'] {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;

  border-radius: var(--face-radius);
}
</style>
