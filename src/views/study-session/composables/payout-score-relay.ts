import { useHandleSlot } from './handle-slot'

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
  const score = useHandleSlot<PayoutScoreHandle>()

  function sweepPayoutScore(): Promise<void> {
    return score.current.value?.sweep() ?? Promise.resolve()
  }

  function cancelPayoutScore() {
    score.current.value?.cancel()
  }

  return {
    registerPayoutScore: score.register,
    unregisterPayoutScore: score.unregister,
    sweepPayoutScore,
    cancelPayoutScore
  }
}
