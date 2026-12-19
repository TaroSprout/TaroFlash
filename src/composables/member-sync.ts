import type { Plugin } from 'vue'
import { pullChanges, sendChanges } from '@/api/changes'
import { useNoticeStore } from '@/stores/notice-store'
import { createSyncLoop, pullMember, sendBatch, syncPass, type SyncPort } from '@/sync'
import { raiseSyncUpdateNotice } from './device-database-notice'
import { startWhenDeviceReady } from './device-ready'
import { runForPaidMember } from './paid-member'

function syncForPaidMember(sync: SyncPort): () => void {
  const send = sendBatch(sync, sendChanges)
  const pull = pullMember(sync, pullChanges)
  const step = syncPass(send, pull)
  const notice = useNoticeStore()
  const onHalt = () => raiseSyncUpdateNotice(notice)

  return runForPaidMember(
    (current_member) => createSyncLoop(step, current_member, { onHalt }),
    sync.onLogged
  )
}

export function memberSyncPlugin(): Plugin {
  return startWhenDeviceReady(syncForPaidMember)
}
