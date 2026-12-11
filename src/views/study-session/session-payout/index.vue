<script setup lang="ts">
import type { gsap } from 'gsap'
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { bonusClips, type StudyBonus } from '@shared/rewards'
import type { PowerUpKey } from '@shared/powerups'
import type { RoundScore } from '@shared/round'
import { dealSfx } from '@/components/rewards'
import PayoutAwardRows from './payout-award-rows.vue'
import PayoutFooter from './payout-footer.vue'
import PayoutLoot from './payout-loot.vue'
import PayoutScore from './payout-score.vue'
import { usePayoutFlow } from './use-payout-flow'
import { useMotionStore } from '@/stores/motion'
import { holdPayout, PAYOUT_HOLDS } from '@/utils/animations/payout-holds'
import { settled } from '@/utils/motion/interrupt'
import {
  buildAwards,
  buildLoot,
  payoutResultOf,
  type PayoutEntrance,
  type PayoutStage
} from './payout'

type SessionPayoutProps = {
  score: RoundScore | null
  target: number | null
  bonuses: readonly StudyBonus[]
  drops: readonly PowerUpKey[]
  beat: PayoutEntrance
}

const { score, target, bonuses, drops, beat } = defineProps<SessionPayoutProps>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'dealt'): void
}>()

defineOptions({ name: 'SessionPayout' })

const motion = useMotionStore()

const score_block = useTemplateRef('score_block')
const rows = useTemplateRef('rows')
const loot = useTemplateRef('loot')
const footer = useTemplateRef('footer')

const { is_cashing, cashOut } = usePayoutFlow({
  cash: () => Promise.resolve(),
  cancel: () => cancel(),
  onFinished: () => emit('close')
})

let mounted = false
let holding: gsap.core.Tween | undefined

const result = computed(() => payoutResultOf(score, target))
const awards = computed(() => buildAwards(bonuses))
const loot_items = computed(() => buildLoot(drops))
const total_earned = computed(() => bonusClips(bonuses))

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

async function play(played: PayoutEntrance) {
  if (played === 'rest') return

  if (!motion.prefers_reduced_motion) await deal()

  if (!mounted || beat !== played || is_cashing.value) return

  emit('dealt')
}

async function deal() {
  const entrance_sfx = dealSfx(awards.value.length)
  const steps = [
    () => hold(PAYOUT_HOLDS.before_sweep),
    () => score_block.value?.sweep(),
    () => hold(PAYOUT_HOLDS.before_rows),
    () => rows.value?.deal(),
    () => hold(PAYOUT_HOLDS.before_loot),
    () => loot.value?.deal(),
    () => hold(PAYOUT_HOLDS.before_footer),
    () => footer.value?.reveal(entrance_sfx)
  ]

  for (const step of steps) {
    if (halted()) return

    await step()
  }
}

function hold(seconds: number): Promise<void> {
  holding = holdPayout(seconds)

  return settled(holding)
}

function halted() {
  return !mounted || is_cashing.value
}

function cancel() {
  holding?.kill()
  score_block.value?.cancel()
  rows.value?.cancel()
  loot.value?.cancel()
  footer.value?.cancel()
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
        <payout-score ref="score_block" class="mb-6" :result="result" :is_dealt="is_dealt" />
        <payout-award-rows ref="rows" :awards="awards" :is_dealt="is_dealt" />
        <payout-loot ref="loot" :loot="loot_items" :is_dealt="is_dealt" />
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
