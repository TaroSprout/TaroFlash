<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PayoutCardBonus from './payout-card-bonus.vue'
import PayoutCardPaperclips from './payout-card-paperclips.vue'
import {
  cashAward,
  dealAward,
  lowerStack,
  restingDepth,
  riseStack,
  stackScale,
  type AwardStack
} from '@/utils/animations/payout-awards'
import { emitSfx } from '@/sfx/bus'
import type { Motion, MotionHandle } from '@/utils/motion/types'
import type { PayoutAward } from './payout'

const DEAL_SFX = [
  'payout.deal-1',
  'payout.deal-2',
  'payout.deal-3',
  'payout.deal-4',
  'payout.deal-5'
] as const

type PayoutAwardStackProps = {
  awards: PayoutAward[]
  is_dealt: boolean
}

const { awards, is_dealt } = defineProps<PayoutAwardStackProps>()

defineExpose({ deal, cash, cancel })

const { t } = useI18n()

const section = useTemplateRef<HTMLElement>('section')
const cards = useTemplateRef<HTMLElement[]>('cards')

const arrived = ref(0)
const cashing = ref(false)

let handles: MotionHandle[] = []
let rise: MotionHandle | undefined

const front_index = computed(() => {
  if (cashing.value) return -1
  if (is_dealt) return awards.length - 1

  return arrived.value - 1
})

onMounted(() => {
  if (!is_dealt && section.value) lowerStack(section.value)
})

onBeforeUnmount(() => rise?.cancel())

function run(motions: MotionHandle[]) {
  handles = motions

  const finished = motions.map(({ done }) => done)

  return Promise.all(finished).then(() => undefined)
}

function measure(els: HTMLElement[]): AwardStack {
  const [first, second] = els
  const peek = first && second ? second.offsetTop - first.offsetTop : 0
  const stage = offstageDistance(section.value)

  return { count: els.length, peek, stage }
}

function offstageDistance(el: HTMLElement | null) {
  const stage = el?.offsetParent

  if (!el || !stage) return 0

  return stage.clientHeight - el.offsetTop
}

function play(build: (index: number, stack: AwardStack) => Motion) {
  const els = cards.value ?? []
  const stack = measure(els)

  return els.map((el, index) => build(index, stack)(el))
}

function deal() {
  arrived.value = 0

  const motions = play((index, stack) => dealAward(index, stack, () => emitDealSfx(index)))

  motions.forEach(({ mark }, index) => mark('arrive').then(() => (arrived.value = index + 1)))

  return run(motions)
}

function emitDealSfx(index: number) {
  emitSfx(DEAL_SFX[Math.min(index, DEAL_SFX.length - 1)]!)
}

function cash() {
  cashing.value = true

  const motions = play(cashAward)

  return run(motions)
}

function restingStyle(index: number) {
  const depth = restingDepth(index, awards.length)

  return { scale: stackScale(depth) }
}

function cancel() {
  for (const handle of handles) handle.cancel()

  handles = []
}

watch(
  () => is_dealt,
  (dealt) => {
    if (dealt && section.value) rise = riseStack(section.value)
  }
)
</script>

<template>
  <section
    v-if="awards.length > 0"
    ref="section"
    data-testid="session-payout__awards"
    class="flex flex-col items-center [--cw:var(--card-w-full)] [--peek:calc(var(--spacing)*5)]"
  >
    <div
      v-for="(award, index) in awards"
      :key="award.key"
      ref="cards"
      :data-testid="`session-payout__award-${award.key}`"
      class="origin-top not-first:-mt-[calc(var(--cw)*8/7-var(--peek))]"
      :class="{ 'opacity-0': !is_dealt }"
      :style="{ zIndex: index }"
    >
      <payout-card-paperclips
        v-if="award.key === 'base'"
        :amount="award.amount"
        :label="t(award.label_key)"
        :front="front_index === index"
        class="origin-top"
        :style="restingStyle(index)"
      />
      <payout-card-bonus
        v-else
        :level="award.amount"
        :label="t(award.label_key)"
        :front="front_index === index"
        class="origin-top"
        :style="restingStyle(index)"
      />
    </div>
  </section>
</template>
