import { computed, type ComputedRef } from 'vue'
import { useMemberStore } from '@/stores/member'

export function usePaidMemberId(): ComputedRef<string | null> {
  const member = useMemberStore()

  return computed(() => (member.plan === 'paid' ? (member.id ?? null) : null))
}
