<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import PayoutAwardStack from './payout-award-stack.vue'
import PayoutFooter from './payout-footer.vue'
import { usePayoutFlow } from './use-payout-flow'
import { useMotionStore } from '@/stores/motion'
import {
  buildAwards,
  dealSfx,
  payoutBalance,
  totalEarned,
  type PayoutEntrance,
  type PayoutStage
} from './payout'

type SessionPayoutProps = {
  clips: number
  balance: number | null
  beat: PayoutEntrance
}

const { clips, balance, beat } = defineProps<SessionPayoutProps>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'dealt'): void
}>()

defineOptions({ name: 'SessionPayout' })

const motion = useMotionStore()

const stack = useTemplateRef('stack')
const footer = useTemplateRef('footer')

const { is_cashing, cashOut } = usePayoutFlow({
  cash: () => stack.value?.cash() ?? Promise.resolve(),
  cancel: () => stack.value?.cancel(),
  onFinished: () => emit('close')
})

let mounted = false

const awards = computed(() => buildAwards(clips))
const total_earned = computed(() => totalEarned(awards.value))
const payout_balance = computed(() => payoutBalance(balance, awards.value))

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
  return stack.value?.deal() ?? Promise.resolve()
}

function land(prev?: PayoutEntrance) {
  if (prev !== 'deal' || motion.prefers_reduced_motion || is_cashing.value) return

  const entrance_sfx = dealSfx(awards.value.length)

  stack.value?.rise()
  footer.value?.reveal(entrance_sfx)
}
</script>

<template>
  <div
    data-testid="session-payout"
    class="flex flex-col items-center gap-6 pt-[calc(var(--dialog-px)+env(safe-area-inset-top))] pb-(--dialog-px)"
  >
    <div
      data-testid="session-payout__content"
      class="flex min-h-0 w-full flex-1 flex-col items-center justify-center"
    >
      <payout-award-stack ref="stack" :awards="awards" :is_dealt="is_dealt" />
    </div>

    <payout-footer
      ref="footer"
      :is_dealt="is_dealt"
      :total_earned="total_earned"
      :balance="payout_balance"
      @cash-out="cashOut"
    />
  </div>
</template>
