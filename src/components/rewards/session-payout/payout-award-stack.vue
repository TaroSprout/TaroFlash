<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import RewardCard, { appearanceOf } from '../reward-card/index.vue'
import PayoutPaperclipsAmount from './payout-paperclips-amount.vue'
import { restingDepth, stackScale } from '@/utils/animations/payout-awards'
import { payoutLabelOf, type PayoutAward } from './payout'
import { useAwardStack } from './award-stack/use-award-stack'

type PayoutAwardStackProps = {
  awards: PayoutAward[]
  is_dealt: boolean
}

const CARD_TILTS = ['-1.5deg', '2.5deg', '-3deg', '1deg']

const { awards, is_dealt } = defineProps<PayoutAwardStackProps>()

defineExpose({
  deal: () => deal(),
  cash: () => cash(),
  cancel: () => cancel(),
  rise: () => rise()
})

const { t } = useI18n()

const section = useTemplateRef<HTMLElement>('section')
const cards = useTemplateRef<HTMLElement[]>('cards')
const tilts = useTemplateRef<HTMLElement[]>('tilts')

const {
  front_key,
  depthOf,
  zIndexOf,
  isTappable,
  tap,
  point,
  leave,
  lift,
  deal,
  cash,
  cancel,
  rise
} = useAwardStack({ awards: () => awards, is_dealt, section, cards, tilts })

function buttonLabelOf(award: PayoutAward) {
  const name_key = payoutLabelOf(award.key)
  const name = t(name_key)

  return t('session-payout.award-card-button-label', { name, count: award.amount }, award.amount)
}

function restingStyle(index: number, award: PayoutAward) {
  const depth = restingDepth(index, awards.length)
  const raised = depthOf(award.key) === 0

  return {
    scale: stackScale(depth),
    '--card-tilt': CARD_TILTS[index % CARD_TILTS.length],
    '--card-shadow-depth': raised ? 'var(--bevel-xs)' : '0px',
    '--card-reveal-delay': '0.35s'
  }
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
      :aria-label="buttonLabelOf(award)"
      :disabled="depthOf(award.key) < 0"
      class="block origin-top not-first:-mt-[calc(var(--cw)*8/7-var(--peek))]"
      :class="{ 'opacity-0': !is_dealt, 'cursor-pointer': isTappable(award.key) }"
      :style="{ zIndex: zIndexOf(award.key) }"
      @click="tap(award.key)"
      @pointerenter="point(award.key, $event)"
      @pointermove="point(award.key, $event)"
      @pointerleave="leave(award.key)"
      @pointerup="lift"
      @pointercancel="leave(award.key)"
    >
      <div ref="tilts" data-testid="session-payout__award-tilt">
        <reward-card
          data-testid="session-payout__award-card"
          :data-palette="appearanceOf(award.key).palette"
          :finish="appearanceOf(award.key).finish"
          :label="t(payoutLabelOf(award.key))"
          :front="front_key === award.key"
          class="origin-top"
          :style="restingStyle(index, award)"
        >
          <template #medal>
            <ui-icon src="paperclip" class="size-[62%] overflow-visible" />
          </template>

          <template #index>
            <payout-paperclips-amount :amount="award.amount" />
          </template>
        </reward-card>
      </div>
    </button>
  </section>
</template>
