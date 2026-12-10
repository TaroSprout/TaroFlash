<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import { formatCount } from '@/utils/number'
import type { TileStats } from './hand-tiles'

type HandTileStatsProps = {
  stats: TileStats
  cover?: DeckCover
}

const { stats, cover } = defineProps<HandTileStatsProps>()

const { t } = useI18n()

const recall_label = computed(() => labelOf(stats.kind === 'known' ? stats.recall : null))

const difficulty_label = computed(() => labelOf(stats.kind === 'known' ? stats.difficulty : null))

function labelOf(value: number | null): string | undefined {
  if (value === null) return undefined

  return formatCount(value)
}
</script>

<template>
  <div
    data-testid="hand-tile__stats"
    :data-palette="cover?.palette"
    class="absolute top-3.5 right-3 flex w-5 mt-(--hand-tile-stats-nudge,0px) mr-(--hand-tile-stats-nudge,0px) [zoom:var(--hand-tile-stats-zoom,1)] flex-col items-center gap-0.5 font-display text-[10px] leading-[1.2] text-(--color-accent) not-[[data-palette]]:text-ink overlay-downgrade:top-[7px] overlay-downgrade:right-[5.67px]"
  >
    <template v-if="stats.kind === 'new'">
      <ui-icon src="star" class="size-[15px] text-(--color-on-accent)" />
      <span data-testid="hand-tile__new" class="mt-0.5 whitespace-nowrap text-(--color-on-accent)">
        {{ t('study-session.hand.tile-new-label') }}
      </span>
    </template>
    <template v-else>
      <div data-testid="hand-tile__battery" class="relative size-5">
        <ui-icon src="battery" class="size-full text-(--color-on-accent)" />
        <span
          v-if="recall_label"
          data-testid="hand-tile__recall"
          class="absolute inset-[35%_15%_30%_0] flex items-center justify-center"
        >
          {{ recall_label }}
        </span>
      </div>
      <div data-testid="hand-tile__torch" class="relative size-5">
        <ui-icon src="torch" class="size-full text-(--color-on-accent)" />
        <span
          v-if="difficulty_label"
          data-testid="hand-tile__difficulty"
          class="absolute inset-[40%_0_5%_5%] flex items-center justify-center"
        >
          {{ difficulty_label }}
        </span>
      </div>
      <ui-icon
        v-if="stats.overdue"
        data-testid="hand-tile__overdue"
        src="stopwatch"
        class="mt-[1.4px] size-5 text-(--color-on-accent)"
      />
    </template>
  </div>
</template>
