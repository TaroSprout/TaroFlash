<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MoonKey } from '@shared/moons'
import { LARGE_CARD } from '../card-size'
import { MOON_ART } from './art'
import BigMoon from './big-moon.vue'
import MoonRing from './moon-ring.vue'

type MoonCardProps = {
  moon: MoonKey
  is_floating?: boolean
}

const { moon, is_floating = false } = defineProps<MoonCardProps>()

const { t } = useI18n()
</script>

<template>
  <div
    data-testid="moon-card"
    class="@container aspect-card rounded-[22%/19.25%] transition-shadow duration-150 ease-out"
    :class="is_floating ? 'shadow-floating' : 'shadow-dealt'"
    :style="{ width: `${LARGE_CARD.width}px` }"
  >
    <div data-testid="moon-card__face" class="relative h-full overflow-hidden rounded-[inherit]">
      <big-moon :moon="moon" class="pointer-events-none absolute inset-0 size-full" />
      <img
        :src="MOON_ART[moon].back"
        alt=""
        data-testid="moon-card__back"
        class="pointer-events-none absolute inset-0 size-full"
      />
      <moon-ring :moon="moon" class="pointer-events-none absolute inset-0 size-full" />
      <img
        :src="MOON_ART[moon].front"
        alt=""
        data-testid="moon-card__front"
        class="pointer-events-none absolute inset-0 size-full"
      />
      <p
        data-testid="moon-card__name"
        class="absolute inset-x-0 top-[89.4%] -translate-y-1/2 text-center font-display text-[length:6.429cqi] leading-none whitespace-nowrap text-moon-card-name"
      >
        {{ t(`moon-card.${moon}.name`) }}
      </p>
    </div>
  </div>
</template>
