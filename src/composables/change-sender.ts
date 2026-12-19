import type { Plugin } from 'vue'
import { sendChanges } from '@/api/changes'
import { createSender, sendBatch, type Changes } from '@/sync'
import { startWhenDeviceReady } from './device-ready'
import { runForPaidMember } from './paid-member'

function sendForPaidMember(changes: Changes): () => void {
  const step = sendBatch(changes, sendChanges)

  return runForPaidMember((current_member) => createSender(step, current_member), changes.onLogged)
}

export function changeSenderPlugin(): Plugin {
  return startWhenDeviceReady(sendForPaidMember)
}
