<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SlottedKey } from '@shared/powerups'
import UiTappable from '@/components/ui-kit/tappable.vue'
import { PowerupCard, presentationOf, type ItemPresentation } from '@/components/items'
import type { SfxOptions } from '@/sfx/roles'
import { useInventoryStore } from '@/stores/inventory'

type PouchCard = ItemPresentation & { key: SlottedKey; name: string }

const { t } = useI18n()
const inventory = useInventoryStore()

const EQUIP_SFX: SfxOptions = { press: 'ui.select' }
const DIMMED_SFX: SfxOptions = { hover: false, press: false }

const full = computed(() => inventory.loadoutFull)

const cards = computed<PouchCard[]>(() =>
  inventory.pouched.map((key) => ({
    key,
    name: t(`shop.item.${key}.name`),
    ...presentationOf(key)
  }))
)

function onTap(key: SlottedKey) {
  if (full.value) return

  inventory.equip(key)
}
</script>

<template>
  <div
    data-testid="hand-pouch-list"
    role="group"
    :aria-label="t('study-session.hand.pouch-list-label')"
    class="flex flex-col gap-2"
  >
    <span v-if="full" data-testid="hand-pouch-list__full" class="sr-only">
      {{ t('study-session.hand.pouch-full-sr-label') }}
    </span>
    <ui-tappable
      v-for="card in cards"
      :key="card.key"
      data-testid="hand-pouch-list__card"
      data-pouch-card
      :data-key="card.key"
      :data-dimmed="full"
      :aria-disabled="full || undefined"
      :aria-label="t('study-session.hand.pouch-equip-label', { name: card.name })"
      :bgx="false"
      :sfx="full ? DIMMED_SFX : EQUIP_SFX"
      class="block w-16 data-[dimmed=false]:cursor-pointer data-[dimmed=true]:opacity-50"
      @tap="onTap(card.key)"
    >
      <powerup-card :division="card.division" :palette="card.palette" :icon="card.icon" />
    </ui-tappable>
  </div>
</template>
