<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import PayoutCardFrame from './payout-card-frame.vue'

type PayoutCardPaperclipsProps = {
  amount: number
  front: boolean
}

const { amount, front } = defineProps<PayoutCardPaperclipsProps>()

const { t } = useI18n()
</script>

<template>
  <payout-card-frame
    data-testid="payout-card-paperclips"
    :label="t('session-payout.paperclips-card-label', { amount })"
    :front="front"
    class="[--card-face:var(--color-reward-clips-paper)] [--card-tilt:-1.5deg] [--card-index-ink:var(--color-reward-clips-ink)] [--card-panel:var(--color-reward-clips-panel)] [--card-sheen-ms:1.1s] [--card-sheen:linear-gradient(115deg,transparent_34%,color-mix(in_oklab,var(--color-reward-spark)_60%,transparent)_48%,transparent_62%)]"
  >
    <template #material>
      <div class="absolute inset-0">
        <div
          data-testid="payout-card-paperclips__pattern"
          class="bgx-aztec size-full bgx-color-(--color-reward-clips-ink) bgx-opacity-5 bgx-size-[calc(var(--cw)*0.2389)]"
        />
      </div>
    </template>

    <template #medal>
      <ui-icon
        src="paperclip"
        class="size-[62%] overflow-visible text-(--color-reward-clips-ink)"
      />
    </template>

    <template #index>
      <span
        data-testid="payout-card-paperclips__amount"
        class="block text-[max(14px,calc(var(--cw)*0.105))] leading-none font-bold whitespace-nowrap [-webkit-text-stroke:0.03em_currentColor]"
      >
        {{ amount }}
      </span>
      <ui-icon src="paperclip" class="block size-[calc(var(--cw)*0.06)] flex-none" />
    </template>
  </payout-card-frame>
</template>
