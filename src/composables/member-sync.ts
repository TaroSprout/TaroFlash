import { computed, type ComputedRef } from 'vue'
import { pullChanges, sendChanges } from '@/api/changes'
import { memberLoaded } from '@/api/members'
import { useMemberStore } from '@/stores/member'
import { useNoticeStore } from '@/stores/notice-store'
import { sessionEvents } from '@/stores/session'
import type { SyncSpec } from '@/sync'
import { raiseSyncUpdateNotice } from './device-database-notice'

function usePaidMemberId(): ComputedRef<string | null> {
  const member = useMemberStore()

  return computed(() => (member.plan === 'paid' ? (member.id ?? null) : null))
}

export function memberSync(): SyncSpec {
  const paid_member_id = usePaidMemberId()
  const notice = useNoticeStore()

  return {
    remote: { send: sendChanges, pull: pullChanges },
    current_member: () => paid_member_id.value,
    wake: [sessionEvents.signedIn.on, memberLoaded.on],
    onHalt: () => raiseSyncUpdateNotice(notice)
  }
}
