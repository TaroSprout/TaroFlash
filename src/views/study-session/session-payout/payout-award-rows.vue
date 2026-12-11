<script setup lang="ts">
import type { gsap } from 'gsap'
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { dealSfx } from '@/components/rewards'
import { dealRows, hideRows } from '@/utils/animations/payout-rows'
import { handBack, settled } from '@/utils/motion/interrupt'
import { emitSfx } from '@/sfx/bus'
import { rowLabelOf, type PayoutAward } from './payout'

type PayoutAwardRowsProps = {
  awards: PayoutAward[]
  is_dealt: boolean
}

const { awards, is_dealt } = defineProps<PayoutAwardRowsProps>()

defineExpose({ deal, cancel })

const { t } = useI18n()

const rows = useTemplateRef<HTMLElement[]>('rows')

let dealing: gsap.core.Timeline | undefined

onMounted(() => {
  if (!is_dealt && rows.value?.length) hideRows(rows.value)
})

onBeforeUnmount(cancel)

function deal(): Promise<void> {
  if (!rows.value?.length) return Promise.resolve()

  dealing = dealRows(rows.value, announce)

  return settled(dealing)
}

function cancel() {
  if (dealing && rows.value) handBack(dealing, rows.value)
}

function announce(index: number) {
  const role = dealSfx(index)

  emitSfx(role)
}
</script>

<template>
  <ul data-testid="session-payout__awards" class="flex flex-col gap-2">
    <li
      v-for="award in awards"
      :key="award.key"
      ref="rows"
      data-testid="session-payout__award-row"
      :data-key="award.key"
      class="flex items-center justify-between gap-3 rounded-4 bg-raised px-4 py-3 text-lg text-ink"
    >
      <span data-testid="session-payout__award-label">{{
        t(rowLabelOf(award.key), award.params)
      }}</span>
      <ui-paperclips data-palette="teal" :amount="award.amount" />
    </li>
  </ul>
</template>
