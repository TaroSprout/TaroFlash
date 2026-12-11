<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import type { RoundScore } from '@shared/round'
import { dealSfx } from '@/components/rewards'
import PayoutAwardRows from './payout-award-rows.vue'
import PayoutFooter from './payout-footer.vue'
import PayoutLoot from './payout-loot.vue'
import PayoutScore from './payout-score.vue'
import { usePayoutFlow } from './use-payout-flow'
import { useMotionStore } from '@/stores/motion'
import {
  buildAwards,
  NO_LOOT,
  payoutResultOf,
  totalEarned,
  type PayoutEntrance,
  type PayoutStage
} from './payout'

type SessionPayoutProps = {
  score: RoundScore | null
  target: number | null
  beat: PayoutEntrance
}

const { score, target, beat } = defineProps<SessionPayoutProps>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'dealt'): void
}>()

defineOptions({ name: 'SessionPayout' })

const motion = useMotionStore()

const rows = useTemplateRef('rows')
const footer = useTemplateRef('footer')

const { is_cashing, cashOut } = usePayoutFlow({
  cash: () => Promise.resolve(),
  cancel: () => rows.value?.cancel(),
  onFinished: () => emit('close')
})

let mounted = false

const result = computed(() => payoutResultOf(score, target))
const awards = computed(() => buildAwards(result.value))
const total_earned = computed(() => totalEarned(awards.value))

const stage = computed<PayoutStage>(() => {
  if (is_cashing.value) return 'cash'
  if (motion.prefers_reduced_motion) return 'rest'

  return beat
})
const is_dealt = computed(() => stage.value === 'rest' || stage.value === 'cash')

onMounted(() => {
  mounted = true

  void play(beat)
})

onBeforeUnmount(() => {
  mounted = false
})

async function play(played: PayoutEntrance, prev?: PayoutEntrance) {
  if (played === 'rest') return land(prev)

  if (!motion.prefers_reduced_motion) await deal()

  if (!mounted || beat !== played || is_cashing.value) return

  emit('dealt')
  await advance(played)
}

async function advance(played: PayoutEntrance) {
  await nextTick()

  if (!mounted || beat === played) return

  return play(beat, played)
}

function deal() {
  return rows.value?.deal() ?? Promise.resolve()
}

function land(prev?: PayoutEntrance) {
  if (prev !== 'deal' || motion.prefers_reduced_motion || is_cashing.value) return

  const entrance_sfx = dealSfx(awards.value.length)

  footer.value?.reveal(entrance_sfx)
}
</script>

<template>
  <div
    data-testid="session-payout"
    class="flex flex-col gap-6 pt-[calc(var(--dialog-px)+env(safe-area-inset-top))] pb-(--dialog-px)"
  >
    <div data-testid="session-payout__content" class="min-h-0 flex-1 overflow-y-auto">
      <div
        data-testid="session-payout__column"
        class="mx-auto flex w-full max-w-110 flex-col gap-6 px-(--dialog-px)"
      >
        <payout-score class="mb-6" :result="result" />
        <payout-award-rows ref="rows" :awards="awards" :is_dealt="is_dealt" />
        <payout-loot :loot="NO_LOOT" />
      </div>
    </div>

    <payout-footer
      ref="footer"
      class="px-(--dialog-px)"
      :is_dealt="is_dealt"
      :total_earned="total_earned"
      @cash-out="cashOut"
    />
  </div>
</template>
