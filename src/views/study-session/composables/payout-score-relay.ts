import { shallowRef } from 'vue'

export type PayoutScoreHandle = {
  sweep: () => Promise<void>
  cancel: () => void
}

export type PayoutScoreHandles = {
  registerPayoutScore: (handle: PayoutScoreHandle) => void
  unregisterPayoutScore: (handle: PayoutScoreHandle) => void
  sweepPayoutScore: () => Promise<void>
  cancelPayoutScore: () => void
}

export function usePayoutScoreRelay(): PayoutScoreHandles {
  const score = shallowRef<PayoutScoreHandle | null>(null)

  function registerPayoutScore(handle: PayoutScoreHandle) {
    score.value = handle
  }

  function unregisterPayoutScore(handle: PayoutScoreHandle) {
    if (score.value === handle) score.value = null
  }

  function sweepPayoutScore(): Promise<void> {
    return score.value?.sweep() ?? Promise.resolve()
  }

  function cancelPayoutScore() {
    score.value?.cancel()
  }

  return { registerPayoutScore, unregisterPayoutScore, sweepPayoutScore, cancelPayoutScore }
}
