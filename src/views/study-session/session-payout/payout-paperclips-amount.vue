<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'

type PayoutPaperclipsAmountProps = {
  amount: number
}

const { amount } = defineProps<PayoutPaperclipsAmountProps>()
</script>

<template>
  <span
    data-testid="payout-card-paperclips__amount"
    class="block text-[max(14px,calc(var(--cw)*0.105))] leading-none font-bold whitespace-nowrap [-webkit-text-stroke:0.03em_currentColor]"
  >
    {{ amount }}
  </span>
  <ui-icon src="paperclip" class="block size-[calc(var(--cw)*0.06)] flex-none" />
</template>
