<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PowerUpKey } from '@/game/session/round'
import { MEDIUM_CARD } from '../card-size'
import { FRAME_LINE, MINOR_ARCANA_ART } from './art'

type MinorArcanaCardProps = {
  power_up: PowerUpKey
}

const { power_up } = defineProps<MinorArcanaCardProps>()

const { t } = useI18n()

const layers = computed(() => {
  const { blobs, hero, eye } = MINOR_ARCANA_ART[power_up]

  return [blobs, FRAME_LINE, hero, eye]
})
</script>

<template>
  <div
    data-testid="minor-arcana-card"
    class="@container aspect-card rounded-[22%/19.25%] shadow-on-table"
    :style="{ width: `${MEDIUM_CARD.width}px` }"
  >
    <div
      data-testid="minor-arcana-card__face"
      class="relative h-full overflow-hidden rounded-[inherit]"
    >
      <img
        v-for="layer in layers"
        :key="layer"
        :src="layer"
        alt=""
        data-testid="minor-arcana-card__art"
        class="pointer-events-none absolute inset-0 size-full"
      />
      <p
        data-testid="minor-arcana-card__name"
        class="absolute inset-x-0 top-[92.5%] -translate-y-1/2 text-center font-display text-[length:6.429cqi] leading-none whitespace-nowrap text-minor-arcana-name"
      >
        {{ t(`minor-arcana-card.${power_up}.name`) }}
      </p>
    </div>
  </div>
</template>
