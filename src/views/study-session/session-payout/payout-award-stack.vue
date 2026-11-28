<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { cashAward, dealAward } from '@/utils/animations/payout-awards'
import type { MotionHandle } from '@/utils/motion/types'
import type { PayoutAward } from './payout'

type PayoutAwardStackProps = {
  awards: PayoutAward[]
  is_dealt: boolean
}

const { awards, is_dealt } = defineProps<PayoutAwardStackProps>()

defineExpose({ deal, cash, cancel })

const { t } = useI18n()

const cards = useTemplateRef<HTMLElement[]>('cards')

let handles: MotionHandle[] = []

function run(motions: MotionHandle[]) {
  handles = motions

  return Promise.all(motions.map(({ done }) => done)).then(() => undefined)
}

function deal() {
  const els = cards.value ?? []

  return run(els.map((el, index) => dealAward(index)(el)))
}

function cash() {
  const els = cards.value ?? []

  return run(els.map((el) => cashAward(el)))
}

function cancel() {
  for (const handle of handles) handle.cancel()

  handles = []
}
</script>

<template>
  <section
    v-if="awards.length > 0"
    data-testid="session-payout__awards"
    class="flex flex-col items-center"
  >
    <div
      v-for="(award, index) in awards"
      :key="award.key"
      ref="cards"
      :data-testid="`session-payout__award-${award.key}`"
      class="flex w-56 items-center justify-between rounded-4 bg-raised px-4 py-3 shadow not-first:-mt-3"
      :class="{ 'opacity-0': !is_dealt }"
      :style="{ zIndex: index }"
    >
      <span class="text-base text-ink">{{ t(award.label_key) }}</span>
      <ui-paperclips class="text-xl font-bold" :amount="award.amount" />
    </div>
  </section>
</template>
