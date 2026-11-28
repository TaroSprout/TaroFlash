import { computed, onScopeDispose, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { useMotionStore } from '@/stores/motion'

export type PayoutStage = 'score' | 'deal' | 'rest' | 'cash'

type PayoutFlowOptions = {
  award_count: MaybeRefOrGetter<number>
  deal: () => Promise<void>
  cash: () => Promise<void>
  cancel: () => void
  onFinished: () => void
}

export function usePayoutFlow({ award_count, deal, cash, cancel, onFinished }: PayoutFlowOptions) {
  const motion = useMotionStore()

  const entry_stage = entryStage()
  const stage = ref<PayoutStage>(entry_stage)
  const is_cashing = computed(() => stage.value === 'cash')
  const is_dealt = computed(() => stage.value === 'rest' || stage.value === 'cash')

  onScopeDispose(cancel)

  function entryStage(): PayoutStage {
    if (motion.prefers_reduced_motion || toValue(award_count) === 0) return 'rest'

    return 'deal'
  }

  async function start() {
    if (stage.value !== 'deal') return

    await deal()

    if (stage.value === 'deal') stage.value = 'rest'
  }

  async function cashOut() {
    if (stage.value === 'cash') return

    cancel()
    stage.value = 'cash'

    if (!motion.prefers_reduced_motion) await cash()

    onFinished()
  }

  return { stage, is_cashing, is_dealt, start, cashOut }
}
