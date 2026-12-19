import type { Plugin } from 'vue'
import { createSender, type Changes } from '@/sync'
import { startWhenDeviceReady } from './device-ready'
import { runForPaidMember } from './paid-member'

function sendForPaidMember(changes: Changes): () => void {
  return runForPaidMember(
    (current_member) => createSender(changes, current_member),
    changes.onLogged
  )
}

export function changeSenderPlugin(): Plugin {
  return startWhenDeviceReady(sendForPaidMember)
}
