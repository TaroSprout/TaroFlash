import { computed, onScopeDispose, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { useMotionStore } from '@/stores/motion'

export type PayoutStage = 'score' | 'deal' | 'rest' | 'cash'

type PayoutFlowOptions = {
  award_count: MaybeRefOrGetter<number>
  deal: () => Promise<void>
  cash: () => Promise<void>
  cancel: () => void
  onDealt: () => void
  onFinished: () => void
}

export function usePayoutFlow({
  award_count,
  deal,
  cash,
  cancel,
  onDealt,
  onFinished
}: PayoutFlowOptions) {
  const motion = useMotionStore()

  const entry_stage = entryStage()
  const stage = ref<PayoutStage>(entry_stage)
  const is_dealt = computed(() => stage.value === 'rest' || stage.value === 'cash')

  onScopeDispose(cancel)

  function entryStage(): PayoutStage {
    if (motion.prefers_reduced_motion || toValue(award_count) === 0) return 'rest'

    return 'deal'
  }

  async function start() {
    if (stage.value !== 'deal') return

    await deal()

    if (stage.value !== 'deal') return

    stage.value = 'rest'
    onDealt()
  }

  async function cashOut() {
    if (stage.value === 'cash') return

    cancel()
    stage.value = 'cash'

    if (!motion.prefers_reduced_motion) await cash()

    onFinished()
  }

  return { stage, is_dealt, start, cashOut }
}
