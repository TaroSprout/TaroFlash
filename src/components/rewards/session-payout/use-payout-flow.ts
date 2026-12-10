import { onScopeDispose, ref } from 'vue'
import { useMotionStore } from '@/stores/motion'

type PayoutFlowOptions = {
  cash: () => Promise<void>
  cancel: () => void
  onFinished: () => void
}

export function usePayoutFlow({ cash, cancel, onFinished }: PayoutFlowOptions) {
  const motion = useMotionStore()

  const is_cashing = ref(false)

  onScopeDispose(cancel)

  async function cashOut() {
    if (is_cashing.value) return

    cancel()
    is_cashing.value = true

    if (!motion.prefers_reduced_motion) await cash()

    onFinished()
  }

  return { is_cashing, cashOut }
}
