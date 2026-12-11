<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiDivider from '@/components/ui-kit/divider.vue'
import { PowerupCard, presentationOf } from '@/components/items'
import { formatCount } from '@/utils/number'
import type { PayoutLoot } from './payout'

type PayoutLootProps = {
  loot: readonly PayoutLoot[]
}

const { loot } = defineProps<PayoutLootProps>()

const { t } = useI18n()

const shown = computed(() =>
  loot.map((item) => ({
    ...item,
    ...presentationOf(item.key),
    count_label: formatCount(item.count)
  }))
)
</script>

<template>
  <section data-testid="session-payout__loot-section" class="flex flex-col gap-3">
    <ui-divider dashed>
      <template #start>
        <h3
          data-testid="session-payout__loot-heading"
          class="shrink-0 font-display text-lg text-ink-muted"
        >
          {{ t('session-payout.loot-heading') }}
        </h3>
      </template>
    </ui-divider>

    <div
      data-testid="session-payout__loot"
      class="grid min-h-24 grid-cols-[repeat(auto-fill,--spacing(16))] gap-3"
    >
      <div
        v-for="item in shown"
        :key="item.key"
        data-testid="session-payout__loot-item"
        :data-key="item.key"
        class="relative w-16"
      >
        <powerup-card :division="item.division" :palette="item.palette" :icon="item.icon" />
        <ui-clipped-chip
          data-testid="session-payout__loot-count"
          data-palette="yellow"
          class="absolute -top-1.5 -right-2 flex h-4.5 min-w-4.5 items-center justify-center px-1.5 text-sm leading-none"
        >
          {{ item.count_label }}
        </ui-clipped-chip>
      </div>
    </div>
  </section>
</template>
