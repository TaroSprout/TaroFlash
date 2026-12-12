import { onScopeDispose, ref } from 'vue'

type PayoutFlowOptions = {
  cancel: () => void
  onFinished: () => void
}

export function usePayoutFlow({ cancel, onFinished }: PayoutFlowOptions) {
  const is_cashing = ref(false)

  onScopeDispose(cancel)

  function cashOut() {
    if (is_cashing.value) return

    cancel()
    is_cashing.value = true
    onFinished()
  }

  return { is_cashing, cashOut }
}
