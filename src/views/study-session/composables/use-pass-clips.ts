import { computed, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { passClipThresholds } from '@/utils/study-rewards/targets'

export function usePassClips(session_id: MaybeRefOrGetter<string>) {
  const pass_ids = shallowRef<number[]>([])

  const thresholds = computed(() => {
    const session = toValue(session_id)

    return passClipThresholds(session, pass_ids.value.length)
  })

  const earned = computed(() => thresholds.value.length)

  function has(card_id: number): boolean {
    return pass_ids.value.includes(card_id)
  }

  function record(card_id: number): number | undefined {
    pass_ids.value = [...pass_ids.value, card_id]

    const count = pass_ids.value.length

    return thresholds.value.at(-1) === count ? count : undefined
  }

  function restore(card_ids: readonly number[]): void {
    pass_ids.value = [...new Set(card_ids)]
  }

  function snapshot(): number[] {
    return [...pass_ids.value]
  }

  return { earned, thresholds, has, record, restore, snapshot }
}
