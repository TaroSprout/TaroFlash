<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'

type PayoutFooterProps = {
  has_awards: boolean
  total_earned: number
  balance_before: number
  balance_after: number
  balance_settled: boolean
}

const { has_awards, total_earned, balance_before, balance_after, balance_settled } =
  defineProps<PayoutFooterProps>()

const emit = defineEmits<{
  (e: 'cash-out'): void
  (e: 'close'): void
}>()

const { t } = useI18n()
</script>

<template>
  <div
    data-testid="session-payout__footer"
    class="mx-auto flex w-full max-w-95 flex-col items-center gap-3"
  >
    <div
      v-if="has_awards && balance_settled"
      data-testid="session-payout__balance"
      class="flex items-center gap-2 text-lg text-ink"
    >
      <ui-paperclips ink-amount scale-icon :amount="balance_before" />
      <span aria-hidden="true">→</span>
      <span data-testid="session-payout__balance-after">{{ balance_after }}</span>
    </div>

    <ui-button
      v-if="has_awards"
      data-testid="session-payout__cash-out"
      full-width
      size="xl"
      :sfx="{ press: 'nav.page-forward' }"
      @press="emit('cash-out')"
    >
      <span class="flex items-center gap-2">
        {{ t('session-payout.cash-out-button') }}
        <ui-paperclips class="text-current!" :amount="total_earned" />
      </span>
    </ui-button>

    <ui-button
      v-else
      neutral
      data-testid="session-payout__close"
      full-width
      size="xl"
      :sfx="{ press: 'nav.page-forward' }"
      @press="emit('close')"
    >
      {{ t('session-payout.close-button') }}
    </ui-button>
  </div>
</template>
