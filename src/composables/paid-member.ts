import { computed, type ComputedRef } from 'vue'
import type { CurrentMember } from '@/sync'
import { memberLoaded } from '@/api/members'
import { useMemberStore } from '@/stores/member'
import { sessionEvents } from '@/stores/session'

export type MemberEngine = { kick: () => Promise<void>; stop: () => void }

export type WakeHook = (handler: () => void) => () => void

export function usePaidMemberId(): ComputedRef<string | null> {
  const member = useMemberStore()

  return computed(() => (member.plan === 'paid' ? (member.id ?? null) : null))
}

export function runForPaidMember(
  create: (current_member: CurrentMember) => MemberEngine,
  wake: WakeHook
): () => void {
  const paid_member_id = usePaidMemberId()
  const engine = create(() => paid_member_id.value)
  const kick = () => void engine.kick()

  const unsubscribes = [wake(kick), sessionEvents.signedIn.on(kick), memberLoaded.on(kick)]

  kick()

  return () => {
    unsubscribes.forEach((unsubscribe) => unsubscribe())
    engine.stop()
  }
}
