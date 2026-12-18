<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import CardFace from './card-face.vue'
import CardCover from './card-cover.vue'
import FaceImageLayer from './face-image-layer.vue'
import CoverImageLayer from './cover-image-layer.vue'
import ImageDropzone from './image-dropzone.vue'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'
import type { CardImageEdit } from '@/composables/card'
import { type CardBase } from '@type/card'
import { cardImageUrl } from '@/api/media'
import { type SfxOptions } from '@/sfx/roles'
import { emitSfx } from '@/sfx/bus'
import { CARD_ATTRIBUTES_DEFAULTS } from '@/utils/deck/defaults'
import { flipEnter, flipLeave } from '@/utils/animations/flip'

type CardProps = Partial<CardBase> & {
  mode?: 'view' | 'edit'
  side?: CardSide
  cover_config?: DeckCover
  card_attributes?: DeckCardAttributes
  // A seam drawn on the card takes the card's own line role, never a station's.
  face_classes?: string
  sfx?: SfxOptions
  error?: boolean
  shimmer?: boolean
  image_edit?: CardImageEdit
  disabled?: boolean
}

const emit = defineEmits<{
  (e: 'flip-complete'): void
  (e: 'flip-out-complete'): void
}>()

const {
  side = 'front',
  mode = 'view',
  cover_config,
  card_attributes,
  front_image_path,
  back_image_path,
  error = false,
  shimmer = false,
  image_edit,
  disabled = false
} = defineProps<CardProps>()

const { t } = useI18n()

const root = useTemplateRef<InstanceType<typeof UiCardFrame>>('root')

const root_el = computed(() => (root.value?.$el as HTMLElement | undefined) ?? null)

const front_image_url = computed(() => {
  if (!front_image_path) return undefined

  return cardImageUrl(front_image_path)
})

const back_image_url = computed(() => {
  if (!back_image_path) return undefined

  return cardImageUrl(back_image_path)
})

const face_edit = computed(() => (mode === 'edit' && side !== 'cover' ? image_edit : undefined))
const active_face = computed<'front' | 'back'>(() => (side === 'back' ? 'back' : 'front'))
const dropzone_mode = computed(() => {
  const layout =
    card_attributes?.[active_face.value]?.image_layout ?? CARD_ATTRIBUTES_DEFAULTS.image_layout

  return layout === 'behind' ? 'corners' : 'region'
})
const region_dropzone = computed(
  () => !!face_edit.value?.has_image.value && !disabled && dropzone_mode.value === 'region'
)
const card_sfx = computed<SfxOptions | undefined>(() =>
  face_edit.value?.has_image.value && dropzone_mode.value === 'corners'
    ? { hover: 'ui.hover' }
    : undefined
)

function onRegionPointerEnter() {
  emitSfx('gesture.tick')
  image_edit?.onPointerEnter()
}

function onEnter(el: Element, done: () => void) {
  flipEnter(el, 'y', () => {
    done()
    emit('flip-complete')
  })
}

function onLeave(el: Element, done: () => void) {
  flipLeave(el, 'y', () => {
    done()
    emit('flip-out-complete')
  })
}
</script>

<template>
  <ui-card-frame
    ref="root"
    data-testid="card"
    translate="no"
    class="card-container"
    :class="{ 'pointer-events-none': disabled }"
    :data-error="error || undefined"
    :data-palette="error ? 'danger' : undefined"
    :data-active="face_edit?.active.value || undefined"
    :data-dragging="image_edit?.dragging.value || undefined"
    :data-loading="face_edit?.pending.value || undefined"
    v-sfx="sfx ?? card_sfx"
  >
    <face-image-layer
      v-if="face_edit"
      :edit="face_edit"
      :dropzone_mode="dropzone_mode"
      :region_dropzone="region_dropzone"
      :root="root_el"
      :disabled="disabled"
    />

    <cover-image-layer v-if="side === 'cover' && image_edit" :edit="image_edit" :root="root_el" />

    <slot></slot>

    <div v-if="shimmer" class="card-shimmer shimmer" aria-hidden="true" />

    <transition :css="false" mode="out-in" @enter="onEnter" @leave="onLeave">
      <card-cover v-if="side === 'cover'" :cover="cover_config" />

      <slot name="front" v-else-if="side === 'front'">
        <card-face
          data-testid="card-face__front"
          :class="face_classes"
          :image="front_image_url"
          :text="front_text"
          :mode="mode"
          :attributes="card_attributes?.front"
        >
          <template v-if="region_dropzone && image_edit" #image>
            <image-dropzone
              mode="region"
              :image="image_edit.image_url.value"
              :active="image_edit.active.value"
              :error="image_edit.error_message.value"
              :remove_label="t('card.image-editor.remove-image-button')"
              @pointerenter="onRegionPointerEnter"
              @pointerleave="image_edit.onPointerLeave"
              @browse="image_edit.openPicker"
              @remove="image_edit.onRemove"
              @dismiss-error="image_edit.onDismissError"
            />
          </template>
          <template v-else #image>
            <slot name="image"></slot>
          </template>
          <template v-if="$slots.editor" #editor>
            <div
              data-testid="card__editor"
              :inert="face_edit?.covered.value || undefined"
              class="h-full w-full"
            >
              <slot name="editor"></slot>
            </div>
          </template>
        </card-face>
      </slot>

      <slot name="back" v-else-if="side === 'back'">
        <card-face
          data-testid="card-face__back"
          :class="face_classes"
          :image="back_image_url"
          :text="back_text"
          :mode="mode"
          :attributes="card_attributes?.back"
        >
          <template v-if="region_dropzone && image_edit" #image>
            <image-dropzone
              mode="region"
              :image="image_edit.image_url.value"
              :active="image_edit.active.value"
              :error="image_edit.error_message.value"
              :remove_label="t('card.image-editor.remove-image-button')"
              @pointerenter="onRegionPointerEnter"
              @pointerleave="image_edit.onPointerLeave"
              @browse="image_edit.openPicker"
              @remove="image_edit.onRemove"
              @dismiss-error="image_edit.onDismissError"
            />
          </template>
          <template v-else #image>
            <slot name="image"></slot>
          </template>
          <template v-if="$slots.editor" #editor>
            <div
              data-testid="card__editor"
              :inert="face_edit?.covered.value || undefined"
              class="h-full w-full"
            >
              <slot name="editor"></slot>
            </div>
          </template>
        </card-face>
      </slot>
    </transition>
  </ui-card-frame>
</template>

<style>
/* In `components` layer so per-card width utilities can override the fluid
   default — unlayered CSS always beats Tailwind's layered utilities. */
@layer components {
  .card-container {
    perspective: 600px;

    --card-bg-color: var(--color-card);
    --card-text-color: var(--color-on-card);
    --card-text-color--placeholder: var(--color-ink-muted);

    position: relative;

    color: var(--card-text-color);
  }
}

/* Calibrated so --card-w-full (314px) reproduces the historical 20px padding;
   floors keep tiny covers from collapsing to sharp corners / illegible icons. */
.card-container > * {
  --face-padding: clamp(2px, 6.369cqi, 42px);
  --face-image-padding: calc(var(--face-padding) / 2);

  /* Chrome (border, icon, pattern) is two-variant — full band here, chunky tiny variant below. */
  --cover-icon-size: clamp(42px, 33%, 200px);
  --card-pattern-scale: 1;
}

/* Tiny cards (list-leading swatches and the like): the fluid band would smear
   away, so switch to intentionally chunky chrome that still reads at ~43px. */
@container (max-width: 72px) {
  .card-container > * {
    --cover-icon-size: 80%;
    --card-pattern-scale: 0.5;
  }
}

/* Behind the translucent loading scrim the placeholder would read through on an
   empty card — hide it while an upload/removal is in flight. */
.card-container[data-loading] {
  --text-editor-placeholder-display: none;
}

.card-shimmer {
  position: absolute;
  inset: 0;
  border-radius: var(--face-radius);
  pointer-events: none;
  z-index: 10;
}
</style>
