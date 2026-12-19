import type { Plugin } from 'vue'
import { sendChanges } from '@/api/changes'
import { createSender, sendBatch, type SyncPort } from '@/sync'
import { startWhenDeviceReady } from './device-ready'
import { runForPaidMember } from './paid-member'

function sendForPaidMember(sync: SyncPort): () => void {
  const step = sendBatch(sync, sendChanges)

  return runForPaidMember((current_member) => createSender(step, current_member), sync.onLogged)
}

export function changeSenderPlugin(): Plugin {
  return startWhenDeviceReady(sendForPaidMember)
}
