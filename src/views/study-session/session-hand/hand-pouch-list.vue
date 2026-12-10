<script setup lang="ts">
import { computed } from 'vue'
import type { ItemKey } from '@shared/items'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import { PowerupCard, presentationOf } from '@/components/items'
import type { SfxOptions } from '@/sfx/roles'

export type PouchListCard = {
  key: ItemKey
  action_label: string
  dimmed: boolean
  count_label?: string
  active?: boolean
}

type HandPouchListProps = {
  cards: PouchListCard[]
  label: string
  status_label?: string
}

const { cards, label, status_label } = defineProps<HandPouchListProps>()

const emit = defineEmits<{
  (e: 'pick', key: ItemKey): void
}>()

const PICK_SFX: SfxOptions = { press: 'ui.select' }
const DIMMED_SFX: SfxOptions = { hover: false, press: false }
const ACTIVE_SFX: SfxOptions = { press: false }

const shown = computed(() => cards.map((card) => ({ ...card, ...presentationOf(card.key) })))

function sfxOf(card: PouchListCard): SfxOptions {
  if (card.dimmed) return DIMMED_SFX
  if (card.active) return ACTIVE_SFX

  return PICK_SFX
}

function onTap(card: PouchListCard) {
  if (card.dimmed) return

  emit('pick', card.key)
}
</script>

<template>
  <div data-testid="hand-pouch-list" role="group" :aria-label="label" class="flex flex-col gap-2">
    <span v-if="status_label" data-testid="hand-pouch-list__full" class="sr-only">
      {{ status_label }}
    </span>
    <ui-tappable
      v-for="card in shown"
      :key="card.key"
      data-testid="hand-pouch-list__card"
      data-pouch-card
      :data-key="card.key"
      :data-dimmed="card.dimmed"
      :aria-disabled="card.dimmed || undefined"
      :aria-label="card.action_label"
      :bgx="false"
      :active="card.active"
      :sfx="sfxOf(card)"
      class="group/pouch block w-16 data-[dimmed=false]:cursor-pointer"
      @tap="onTap(card)"
    >
      <span
        data-testid="hand-pouch-list__face"
        class="relative block group-data-[dimmed=true]/pouch:opacity-50"
      >
        <powerup-card :division="card.division" :palette="card.palette" :icon="card.icon" />
        <ui-clipped-chip
          v-if="card.count_label"
          data-testid="hand-pouch-list__count"
          data-palette="yellow"
          :data-active="card.active"
          class="absolute -top-1.5 -right-2 flex h-4.5 min-w-4.5 items-center justify-center px-1.5 text-sm leading-none data-[active=true]:[--chip-bg:var(--color-raised)] data-[active=true]:[--chip-fg:var(--color-ink)]"
        >
          {{ card.count_label }}
        </ui-clipped-chip>
      </span>
    </ui-tappable>
  </div>
</template>
