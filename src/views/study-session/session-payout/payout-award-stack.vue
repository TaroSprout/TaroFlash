<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import type { PayoutAward } from './payout'

type PayoutAwardStackProps = {
  awards: PayoutAward[]
  is_dealt: boolean
  is_cashing: boolean
}

const { awards, is_dealt, is_cashing } = defineProps<PayoutAwardStackProps>()

const { t } = useI18n()

function awardClass() {
  if (is_cashing) return 'opacity-0 -translate-y-4'
  if (is_dealt) return 'opacity-100 translate-y-0'

  return 'opacity-0 translate-y-4'
}

function awardDelay(index: number) {
  return is_dealt ? `${index * 200}ms` : '0ms'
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
      :data-testid="`session-payout__award-${award.key}`"
      class="flex w-56 items-center justify-between rounded-4 bg-raised px-4 py-3 shadow transition-all duration-300 motion-reduce:transition-none not-first:-mt-3"
      :class="awardClass()"
      :style="{ transitionDelay: awardDelay(index), zIndex: index }"
    >
      <span class="text-base text-ink">{{ t(award.label_key) }}</span>
      <ui-paperclips class="text-xl font-bold" :amount="award.amount" />
    </div>
  </section>
</template>
