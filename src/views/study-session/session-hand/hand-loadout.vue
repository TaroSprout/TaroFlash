<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { LOADOUT_SLOTS, type SlottedKey } from '@shared/powerups'
import UiTappable from '@/components/ui-kit/tappable.vue'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'
import { PowerupCard, presentationOf, type ItemPresentation } from '@/components/items'
import type { SfxOptions } from '@/sfx/roles'
import { useInventoryStore } from '@/stores/inventory'

type LoadoutCard = ItemPresentation & { key: SlottedKey; name: string }

type LoadoutSlot = { index: number; card: LoadoutCard | null }

const { t } = useI18n()
const inventory = useInventoryStore()

const UNEQUIP_SFX: SfxOptions = { press: 'ui.deselect' }

const slots = computed<LoadoutSlot[]>(() =>
  Array.from({ length: LOADOUT_SLOTS }, (_, index) => {
    const key = inventory.effectiveLoadout[index]

    return { index, card: key ? cardOf(key) : null }
  })
)

function cardOf(key: SlottedKey): LoadoutCard {
  const name = t(`shop.item.${key}.name`)

  return { key, name, ...presentationOf(key) }
}
</script>

<template>
  <div
    data-testid="hand-loadout"
    role="group"
    :aria-label="t('study-session.hand.loadout-label')"
    class="flex justify-center gap-2"
  >
    <div
      v-for="slot in slots"
      :key="slot.index"
      data-testid="hand-loadout__slot"
      data-deal-slot
      :data-key="slot.card?.key"
      :data-empty="slot.card === null || undefined"
      class="w-16"
    >
      <ui-tappable
        v-if="slot.card"
        data-testid="hand-loadout__card"
        :aria-label="t('study-session.hand.loadout-unequip-label', { name: slot.card.name })"
        :bgx="false"
        :sfx="UNEQUIP_SFX"
        class="block w-full cursor-pointer"
        @tap="inventory.unequip(slot.card.key)"
      >
        <powerup-card
          :division="slot.card.division"
          :palette="slot.card.palette"
          :icon="slot.card.icon"
        />
      </ui-tappable>
      <ui-card-frame v-else>
        <div
          data-testid="hand-loadout__empty"
          class="size-full rounded-(--face-radius) border-2 border-dashed border-line"
        >
          <span class="sr-only">{{ t('study-session.hand.loadout-empty-slot-label') }}</span>
        </div>
      </ui-card-frame>
    </div>
  </div>
</template>
