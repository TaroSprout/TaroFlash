import { computed, ref, shallowRef, type MaybeRefOrGetter } from 'vue'
import type { RewardState } from '@shared/rewards'
import { useRewardStateQuery } from '@/api/rewards'

export function useConfirmedRewardState(member_id: MaybeRefOrGetter<string | undefined>) {
  const query = useRewardStateQuery(member_id)
  const sending = ref(false)
  const frozen = shallowRef<RewardState | undefined>()

  let latest_run = 0

  const confirmed = computed(() => (sending.value ? frozen.value : query.data.value))

  async function sendingDuring<Result>(work: () => Promise<Result>): Promise<Result> {
    const this_run = ++latest_run
    frozen.value = confirmed.value
    sending.value = true

    try {
      return await work()
    } finally {
      if (this_run === latest_run) sending.value = false
    }
  }

  function reset(): void {
    latest_run++
    sending.value = false
    frozen.value = undefined
  }

  return { confirmed, sendingDuring, reset }
}
