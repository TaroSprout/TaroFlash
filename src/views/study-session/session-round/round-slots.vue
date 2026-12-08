<script setup lang="ts">
import { computed } from 'vue'
import { LOADOUT_SLOTS, type SlottedKey } from '@shared/powerups'
import { PowerupCard, presentationOf } from '@/components/items'
import UiCardFrame from '@/components/ui-kit/card-frame.vue'

type RoundSlotsProps = {
  loadout: readonly SlottedKey[]
}

const { loadout } = defineProps<RoundSlotsProps>()

const slots = computed(() =>
  Array.from({ length: LOADOUT_SLOTS }, (_, slot) => {
    const key = loadout[slot]

    return key ? { key, ...presentationOf(key) } : null
  })
)
</script>

<template>
  <div data-testid="round-slots" aria-hidden="true" class="flex justify-center gap-2">
    <div
      v-for="(item, slot) in slots"
      :key="slot"
      data-testid="round-slots__slot"
      :data-key="item?.key"
      class="w-16"
    >
      <powerup-card
        v-if="item"
        :division="item.division"
        :palette="item.palette"
        :icon="item.icon"
      />
      <ui-card-frame v-else>
        <div class="size-full rounded-3_5 border-2 border-dashed border-ink bg-surface"></div>
      </ui-card-frame>
    </div>
  </div>
</template>
