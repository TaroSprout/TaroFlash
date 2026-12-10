<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import PayoutScore from './payout-score.vue'
import PayoutAwardStack from './payout-award-stack.vue'
import PayoutFooter from './payout-footer.vue'
import { usePayoutFlow } from './use-payout-flow'
import { useMotionStore } from '@/stores/motion'
import {
  balanceAfter,
  balanceBefore,
  buildAwards,
  ratingSegments,
  dealSfx,
  totalEarned,
  type PayoutEarnings,
  type PayoutEntrance,
  type PayoutStage,
  type PayoutTally
} from './payout'
import type { CardReviewResult } from '@type/study-session'

type SessionPayoutProps = {
  results: CardReviewResult[]
  tally: PayoutTally
  earnings: PayoutEarnings | null
  beat: PayoutEntrance
}

type Performed = Exclude<PayoutEntrance, 'rest'>

const { results, tally, earnings, beat } = defineProps<SessionPayoutProps>()

const emit = defineEmits<{
  (e: 'open-stats'): void
  (e: 'close'): void
  (e: 'filled', award_count: number): void
  (e: 'dealt'): void
  (e: 'settled'): void
}>()

defineOptions({ name: 'SessionPayout' })

const motion = useMotionStore()

const frame = useTemplateRef<HTMLElement>('frame')
const score = useTemplateRef('score')
const stack = useTemplateRef('stack')
const footer = useTemplateRef('footer')

const { is_cashing, cashOut } = usePayoutFlow({
  cash: () => stack.value?.cash() ?? Promise.resolve(),
  cancel: () => {
    score.value?.cancel()
    stack.value?.cancel()
  },
  onFinished: () => emit('close')
})

let mounted = false

const segments = computed(() => ratingSegments(results))

const awards = computed(() => buildAwards(earnings))
const total_earned = computed(() => totalEarned(awards.value))
const balance_after = computed(() => balanceAfter(earnings))
const balance_before = computed(() => balanceBefore(earnings, awards.value))
const has_awards = computed(() => awards.value.length > 0)

const stage = computed<PayoutStage>(() => {
  if (is_cashing.value) return 'cash'
  if (motion.prefers_reduced_motion) return 'rest'

  return beat
})
const is_dealt = computed(() => stage.value === 'rest' || stage.value === 'cash')

onMounted(() => {
  mounted = true

  if (frame.value) score.value?.place(frame.value)

  void play(beat)
})

onBeforeUnmount(() => {
  mounted = false
})

async function play(played: PayoutEntrance, prev?: PayoutEntrance) {
  if (played === 'rest') return land(prev)

  if (!motion.prefers_reduced_motion) await perform(played)

  if (!mounted || beat !== played || is_cashing.value) return

  complete(played)
  await advance(played)
}

async function advance(played: Performed) {
  await nextTick()

  if (!mounted || beat === played) return

  return play(beat, played)
}

function perform(played: Performed) {
  if (played === 'score') return score.value?.fill() ?? Promise.resolve()
  if (played === 'settle') return score.value?.morph() ?? Promise.resolve()

  void score.value?.morph()

  return stack.value?.deal() ?? Promise.resolve()
}

function complete(played: Performed) {
  if (played === 'score') return emit('filled', awards.value.length)
  if (played === 'deal') return emit('dealt')

  emit('settled')
}

function land(prev?: PayoutEntrance) {
  const finished = prev === 'deal' || prev === 'settle'

  if (!finished || motion.prefers_reduced_motion || is_cashing.value) return

  const entrance_sfx = dealSfx(awards.value.length)

  stack.value?.rise()
  footer.value?.reveal(entrance_sfx)
}
</script>

<template>
  <div
    ref="frame"
    data-testid="session-payout"
    class="flex flex-col items-center gap-6 pt-[calc(var(--dialog-px)+env(safe-area-inset-top))] pb-(--dialog-px)"
  >
    <payout-score
      ref="score"
      :segments="segments"
      :correct="tally.correct"
      :total="tally.total"
      :new_count="tally.new_count"
      :stage="stage"
      :has_awards="has_awards"
      @open-stats="emit('open-stats')"
    />

    <div
      data-testid="session-payout__content"
      class="flex min-h-0 w-full flex-1 flex-col items-center justify-center"
    >
      <payout-award-stack ref="stack" :awards="awards" :is_dealt="is_dealt" />
    </div>

    <payout-footer
      ref="footer"
      :has_awards="has_awards"
      :is_dealt="is_dealt"
      :total_earned="total_earned"
      :balance_before="balance_before"
      :balance_after="balance_after"
      @cash-out="cashOut"
      @close="emit('close')"
    />
  </div>
</template>
