<script setup lang="ts">
import { computed, inject, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { popScrimReveal } from '@/utils/animations/scrim-reveal'
import { emitSfx } from '@/sfx/bus'
import { useLocalRef } from '@/composables/storage/local-ref'
import { windowLayoutKey } from '@/components/layout-kit/paged-window/layout'
import { useStageHeight } from '@/components/layout-kit/stage/use-stage-height'

defineSlots<{
  default(): any
}>()

const ADVANCED_REVEALED_KEY = 'deck-settings-advanced-revealed'

const { t } = useI18n()

// Whether the advanced fields are showing is a per-machine preference — a
// power user shouldn't have to reveal them on every visit.
const revealed = useLocalRef(ADVANCED_REVEALED_KEY, false)

// Tracks paged-window's own phone breakpoint, so the panel collapses exactly
// when the tab drops to a single column and the reserved height would push the
// save button off screen.
const layout_mode = inject(windowLayoutKey)!

// Each layer's at-rest opacity is class-driven so the restored state paints
// correctly on first render; from the first toggle onwards gsap's inline
// opacity/scale wins over the class, and the two always agree on the endpoint.
const scrim = useTemplateRef<HTMLElement>('scrim')
const badge_content = useTemplateRef<HTMLElement>('badge_content')
const fields = useTemplateRef<HTMLElement>('fields')
const fields_content = useTemplateRef<HTMLElement>('fields_content')

const { driveHeight } = useStageHeight(fields, fields_content, { active: () => false })

const is_phone = computed(() => layout_mode.value === 'phone')

function toggleRevealed() {
  if (!scrim.value || !badge_content.value || !fields.value || !fields_content.value) return

  revealed.value = !revealed.value
  emitSfx('ui.press')
  popScrimReveal(scrim.value, badge_content.value, fields.value, revealed.value, {
    collapse: is_phone.value,
    driveHeight,
    content: fields_content.value
  })
}
</script>

<template>
  <div data-testid="advanced-reveal" class="relative grid">
    <ui-tooltip
      element="button"
      :text="t('deck.settings-modal.review-pacing.advanced-hide-tooltip')"
      data-testid="advanced-reveal__badge"
      data-station="window"
      class="absolute -top-3 left-1/2 z-1 -translate-x-1/2 rounded-full bg-surface px-4 py-1 text-base text-ink-muted"
      :class="!revealed && 'pointer-events-none'"
      @click="toggleRevealed"
    >
      <span
        ref="badge_content"
        data-testid="advanced-reveal__badge-content"
        class="flex cursor-pointer items-center gap-2"
        :class="!revealed && 'opacity-0'"
      >
        <ui-icon src="eye-close" class="size-4.5" />
        {{ t('deck.settings-modal.review-pacing.advanced-label') }}
      </span>
    </ui-tooltip>

    <button
      ref="scrim"
      type="button"
      data-testid="advanced-reveal__scrim"
      class="col-start-1 row-start-1 flex cursor-pointer flex-col items-center justify-center gap-4 text-ink-muted"
      :class="revealed && 'pointer-events-none opacity-0'"
      @click="toggleRevealed"
    >
      <ui-icon src="eye" class="size-10" />
      {{ t('deck.settings-modal.review-pacing.advanced-toggle') }}
    </button>

    <div
      ref="fields"
      data-testid="advanced-reveal__fields"
      class="col-start-1 row-start-1"
      :class="
        !revealed &&
        'pointer-events-none opacity-0 overlay-downgrade-flush:h-0 overlay-downgrade-flush:overflow-hidden'
      "
    >
      <div
        ref="fields_content"
        data-testid="advanced-reveal__fields-content"
        class="flex flex-col gap-4"
      >
        <slot></slot>
      </div>
    </div>
  </div>
</template>
