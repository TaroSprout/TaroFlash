<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AnimalKey } from '@/game/session/run'
import { LARGE_CARD } from '../card-size'
import { ANIMAL_ART, ANIMAL_FRAME } from './art'

type AnimalCardProps = {
  animal: AnimalKey
  is_raised?: boolean
}

const { animal, is_raised = false } = defineProps<AnimalCardProps>()

const { t } = useI18n()

const drawing = computed(() => ANIMAL_ART[animal])
</script>

<template>
  <div
    data-testid="animal-card"
    class="@container aspect-card rounded-[22%/19.25%] transition-shadow duration-150 ease-out"
    :class="is_raised ? 'shadow-raised' : 'shadow-dealt'"
    :style="{ width: `${LARGE_CARD.width}px` }"
  >
    <div data-testid="animal-card__face" class="relative h-full overflow-hidden rounded-[inherit]">
      <img
        :src="ANIMAL_FRAME"
        alt=""
        data-testid="animal-card__frame"
        class="pointer-events-none absolute inset-0 size-full"
      />
      <img
        :src="drawing"
        alt=""
        data-testid="animal-card__drawing"
        class="pointer-events-none absolute inset-0 size-full"
      />
      <img
        :src="drawing"
        alt=""
        data-testid="animal-card__drawing-inverted"
        class="pointer-events-none absolute inset-0 size-full rotate-180"
      />
      <p
        data-testid="animal-card__name"
        class="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-[length:6.429cqi] leading-none whitespace-nowrap text-animal-card-name"
      >
        {{ t(`animal-card.${animal}.name`) }}
      </p>
    </div>
  </div>
</template>
