<script setup lang="ts">
import Card from '@/components/card/index.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import type { SfxOptions } from '@/sfx/roles'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type DeckThumbnailProps = {
  deck?: Deck
  hide_title?: boolean
  // Skips the hover-to-reveal fade — the corner action stays visible unconditionally.
  corner_action_always_visible?: boolean
  card_count_always_visible?: boolean
  // True while the grid is in drag-to-reorder mode — the card is a drag handle, not tappable.
  rearranging?: boolean
  // True for the card currently being picked up — shows a lift shadow.
  dragging?: boolean
  // Holds the hover/press look open, e.g. while the card's options menu is up.
  active?: boolean
  // Overrides the deck's own `is_locked`, so a caller can dim/lock a card optimistically
  // ahead of a backend round-trip (e.g. after a reorder crosses the 10th position).
  locked?: boolean
  sfx?: SfxOptions
}

const {
  deck,
  corner_action_always_visible = false,
  card_count_always_visible = false,
  rearranging = false,
  dragging = false,
  active = false,
  // Explicit `undefined` opts out of Vue's absent-Boolean-to-`false` coercion, so the
  // `deck?.is_locked` fallback below still fires when a caller omits `locked` entirely.
  locked = undefined,
  sfx
} = defineProps<DeckThumbnailProps>()

const emit = defineEmits<{ press: [e: MouseEvent] }>()

const { t } = useI18n()

const is_locked = computed(() => locked ?? deck?.is_locked ?? false)
</script>

<template>
  <ui-tappable
    as="div"
    :bgx="false"
    data-testid="deck-thumbnail"
    :data-locked="is_locked || undefined"
    class="relative h-min touch-manipulation pointer-fine:hover:scale-102 pointer-fine:transition-transform duration-75"
    :class="[
      rearranging
        ? 'cursor-grab'
        : 'data-[tap-active=true]:scale-101 pointer-coarse:data-[tap-active=true]:scale-105 cursor-pointer',
      dragging && 'drop-shadow-sm'
    ]"
    :active="active"
    :sfx="{ hover: 'ui.hover', ...sfx }"
    @tap="emit('press', $event)"
  >
    <card
      side="cover"
      :cover_config="deck?.cover_config"
      :class="[
        { 'pointer-events-none select-none': rearranging },
        is_locked && 'opacity-40 pointer-fine:transition-opacity'
      ]"
    />

    <ui-button
      v-if="is_locked"
      data-testid="deck-thumbnail__lock"
      icon-only
      icon-left="lock"
      neutral
      class="absolute! -top-1 -right-1 z-10 ring-4 ring-surface pointer-events-none"
      :class="
        !$slots['corner-action']
          ? 'opacity-100'
          : corner_action_always_visible || active
            ? 'opacity-0'
            : 'opacity-100 pointer-fine:group-hover/tappable:opacity-0'
      "
    />

    <div
      v-if="$slots['corner-action']"
      data-testid="deck-thumbnail__corner-action"
      class="absolute -top-1 -right-1"
      :class="
        corner_action_always_visible || active
          ? 'opacity-100 pointer-events-auto'
          : 'opacity-0 pointer-fine:group-hover/tappable:opacity-100'
      "
    >
      <slot name="corner-action"></slot>
    </div>

    <div
      v-if="!hide_title"
      data-testid="deck-thumbnail__title"
      class="absolute w-full -bottom-2.5 bg-raised p-4 rounded-5.5"
    >
      <slot name="actions"></slot>
      <h2 class="text-xl text-center text-ink">{{ deck?.title }}</h2>
      <p
        v-if="deck?.card_count !== undefined"
        data-testid="deck-thumbnail__card-count"
        class="absolute -top-4 right-0 bg-raised-tint p-1 px-2 rounded-t-3 rounded-bl-3 text-base text-center text-ink"
        :class="
          card_count_always_visible
            ? 'opacity-100'
            : 'opacity-0 pointer-fine:group-hover/tappable:opacity-100'
        "
      >
        {{ t('deck-thumbnail.card-count-label', deck.card_count) }}
      </p>
    </div>
  </ui-tappable>
</template>
