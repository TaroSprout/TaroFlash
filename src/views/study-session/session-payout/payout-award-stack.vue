<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import PayoutCardBonus from './payout-card-bonus.vue'
import PayoutCardPaperclips from './payout-card-paperclips.vue'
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

  const finished = motions.map(({ done }) => done)

  return Promise.all(finished).then(() => undefined)
}

function deal() {
  const els = cards.value ?? []

  const motions = els.map((el, index) => dealAward(index)(el))

  return run(motions)
}

function cash() {
  const els = cards.value ?? []

  const motions = els.map((el) => cashAward(el))

  return run(motions)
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
    class="flex flex-col items-center [--cw:calc(var(--spacing)*44)] [--peek:calc(var(--spacing)*5)]"
  >
    <div
      v-for="(award, index) in awards"
      :key="award.key"
      ref="cards"
      :data-testid="`session-payout__award-${award.key}`"
      class="not-first:-mt-[calc(var(--cw)*8/7-var(--peek))]"
      :class="{ 'opacity-0': !is_dealt }"
      :style="{ zIndex: index }"
    >
      <payout-card-paperclips
        v-if="award.key === 'base'"
        :amount="award.amount"
        :label="t(award.label_key)"
        :live="is_dealt"
      />
      <payout-card-bonus
        v-else
        :level="award.amount"
        :label="t(award.label_key)"
        :live="is_dealt"
      />
    </div>
  </section>
</template>
