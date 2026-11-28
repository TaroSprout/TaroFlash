<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import RewardCard from '@/components/reward-card/index.vue'
import PayoutBonusFlames from './payout-bonus-flames.vue'
import { restingDepth, stackScale } from '@/utils/animations/payout-awards'
import { bonusLevel, type PayoutAward } from './payout'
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

const { t } = useI18n()

const section = useTemplateRef<HTMLElement>('section')
const cards = useTemplateRef<HTMLElement[]>('cards')

const { front_key, depthOf, zIndexOf, isTappable, tap, point, leave, deal, cash, cancel, rise } =
  useAwardStack({ awards: () => awards, is_dealt, section, cards })

function restingStyle(award: PayoutAward, index: number) {
  const depth = restingDepth(index, awards.length)

  return {
    scale: stackScale(depth),
    '--card-tilt': award.key === 'base' ? '-1.5deg' : '2.5deg',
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
      :disabled="depthOf(award.key) < 0"
      class="block origin-top not-first:-mt-[calc(var(--cw)*8/7-var(--peek))]"
      :class="{ 'opacity-0': !is_dealt, 'cursor-pointer': isTappable(award.key) }"
      :style="{ zIndex: zIndexOf(award.key) }"
      @click="tap(award.key)"
      @pointerenter="point(award.key, $event)"
      @pointermove="point(award.key, $event)"
      @pointerleave="leave(award.key)"
    >
      <reward-card
        v-if="award.key === 'base'"
        data-testid="payout-card-paperclips"
        data-palette="teal"
        finish="plain"
        :label="t('session-payout.paperclips-card-label', { amount: award.amount })"
        :front="front_key === award.key"
        class="origin-top"
        :style="restingStyle(award, index)"
      >
        <template #medal>
          <ui-icon src="paperclip" class="size-[62%] overflow-visible" />
        </template>

        <template #index>
          <span
            data-testid="payout-card-paperclips__amount"
            class="block text-[max(14px,calc(var(--cw)*0.105))] leading-none font-bold whitespace-nowrap [-webkit-text-stroke:0.03em_currentColor]"
          >
            {{ award.amount }}
          </span>
          <ui-icon src="paperclip" class="block size-[calc(var(--cw)*0.06)] flex-none" />
        </template>
      </reward-card>

      <reward-card
        v-else
        data-testid="payout-card-bonus"
        data-palette="orange"
        finish="foil"
        :label="t('session-payout.bonus-card-label', { level: bonusLevel(award.amount) })"
        :front="front_key === award.key"
        class="origin-top"
        :style="restingStyle(award, index)"
      >
        <template #medal>
          <ui-icon src="flame" class="size-[58%]" />
        </template>

        <template #index>
          <payout-bonus-flames :level="bonusLevel(award.amount)" />
        </template>
      </reward-card>
    </button>
  </section>
</template>
