import { computed, ref, shallowRef, type MaybeRefOrGetter } from 'vue'
import type { RewardState } from '@shared/rewards'
import { useRewardStateQuery } from '@/api/rewards'

export function useConfirmedRewardState(member_id: MaybeRefOrGetter<string | undefined>) {
  const query = useRewardStateQuery(member_id)
  const sending = ref(false)
  const frozen = shallowRef<RewardState | undefined>()

  let hold = 0

  const confirmed = computed(() => (sending.value ? frozen.value : query.data.value))

  async function holdDuring<Result>(work: () => Promise<Result>): Promise<Result> {
    const mine = ++hold
    frozen.value = confirmed.value
    sending.value = true

    try {
      return await work()
    } finally {
      if (mine === hold) sending.value = false
    }
  }

  function reset(): void {
    hold++
    sending.value = false
    frozen.value = undefined
  }

  return { confirmed, holdDuring, reset }
}
