<script setup lang="ts">
import { useTemplateRef } from 'vue'
import PayoutCardBonus from './payout-card-bonus.vue'
import PayoutCardPaperclips from './payout-card-paperclips.vue'
import { restingDepth, stackScale } from '@/utils/animations/payout-awards'
import type { PayoutAward } from './payout'
import { useAwardStack } from './award-stack/use-award-stack'

type PayoutAwardStackProps = {
  awards: PayoutAward[]
  is_dealt: boolean
}

const { awards, is_dealt } = defineProps<PayoutAwardStackProps>()

defineExpose({
  deal: () => deal(),
  cash: () => cash(),
  cancel: () => cancel(),
  rise: () => rise()
})

const section = useTemplateRef<HTMLElement>('section')
const cards = useTemplateRef<HTMLElement[]>('cards')

const { front_key, depthOf, zIndexOf, isTappable, tap, point, leave, deal, cash, cancel, rise } =
  useAwardStack({ awards: () => awards, is_dealt, section, cards })

function restingStyle(index: number) {
  const depth = restingDepth(index, awards.length)

  return { scale: stackScale(depth) }
}
</script>

<template>
  <section
    v-if="awards.length > 0"
    ref="section"
    data-testid="session-payout__awards"
    class="flex flex-col items-center [--cw:var(--card-w-full)] [--peek:calc(var(--spacing)*5)]"
  >
    <button
      v-for="(award, index) in awards"
      :key="award.key"
      ref="cards"
      type="button"
      :data-testid="`session-payout__award-${award.key}`"
      :disabled="depthOf(award.key) < 0"
      class="block origin-top not-first:-mt-[calc(var(--cw)*8/7-var(--peek))]"
      :class="{ 'opacity-0': !is_dealt, 'cursor-pointer': isTappable(award.key) }"
      :style="{ zIndex: zIndexOf(award.key) }"
      @click="tap(award.key)"
      @pointerenter="point(award.key, $event)"
      @pointermove="point(award.key, $event)"
      @pointerleave="leave(award.key)"
    >
      <payout-card-paperclips
        v-if="award.key === 'base'"
        :amount="award.amount"
        :front="front_key === award.key"
        class="origin-top"
        :style="restingStyle(index)"
      />
      <payout-card-bonus
        v-else
        :level="award.amount"
        :front="front_key === award.key"
        class="origin-top"
        :style="restingStyle(index)"
      />
    </button>
  </section>
</template>
