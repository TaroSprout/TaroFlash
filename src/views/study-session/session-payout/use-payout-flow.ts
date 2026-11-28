import { computed, onScopeDispose, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { useMotionStore } from '@/stores/motion'

export type PayoutStage = 'score' | 'deal' | 'rest' | 'cash'

type PayoutFlowOptions = {
  award_count: MaybeRefOrGetter<number>
  onFinished: () => void
}

const SCORE_MS = 600
const DEAL_STEP_MS = 200
const DEAL_SETTLE_MS = 300
const CASH_MS = 400

export function usePayoutFlow({ award_count, onFinished }: PayoutFlowOptions) {
  const motion = useMotionStore()

  const stage = ref<PayoutStage>('score')
  const is_cashing = computed(() => stage.value === 'cash')
  const is_dealt = computed(() => stage.value === 'deal' || stage.value === 'rest')

  let timer: ReturnType<typeof setTimeout> | undefined

  onScopeDispose(() => clearTimeout(timer))

  function after(ms: number, next: () => void) {
    clearTimeout(timer)
    timer = setTimeout(next, ms)
  }

  function toRest() {
    clearTimeout(timer)
    stage.value = 'rest'
  }

  function toDeal() {
    stage.value = 'deal'

    const deal_ms = toValue(award_count) * DEAL_STEP_MS + DEAL_SETTLE_MS

    after(deal_ms, toRest)
  }

  function start() {
    if (motion.prefers_reduced_motion || toValue(award_count) === 0) {
      toRest()
      return
    }

    after(SCORE_MS, toDeal)
  }

  function cashOut() {
    if (stage.value === 'cash') return

    clearTimeout(timer)
    stage.value = 'cash'

    if (motion.prefers_reduced_motion) {
      onFinished()
      return
    }

    after(CASH_MS, onFinished)
  }

  return { stage, is_cashing, is_dealt, start, cashOut }
}
