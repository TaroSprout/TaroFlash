<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { formatCount } from '@/utils/number'
import { useBalanceSpend } from './composables/use-balance-spend'

const { t } = useI18n()
const pill = useTemplateRef<InstanceType<typeof UiPaperclips>>('pill')
const floater = useTemplateRef<HTMLElement>('floater')
const { shown, spent } = useBalanceSpend({
  pill: () => pill.value?.$el,
  floater: () => floater.value
})
</script>

<template>
  <div data-testid="shop-balance" class="relative">
    <ui-paperclips ref="pill" data-testid="shop-balance__pill" pill ink-amount :amount="shown" />
    <span
      ref="floater"
      data-testid="shop-balance__floater"
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-full text-center text-base whitespace-nowrap text-(--color-on-accent) opacity-0"
    >
      {{ t('shop.balance.spent-label', { amount: formatCount(spent) }) }}
    </span>
  </div>
</template>
