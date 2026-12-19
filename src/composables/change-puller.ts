import type { Plugin } from 'vue'
import { pullChanges } from '@/api/changes'
import { createPuller, pullMember, type SyncPort } from '@/sync'
import { startWhenDeviceReady } from './device-ready'
import { runForPaidMember } from './paid-member'

function pullForPaidMember(sync: SyncPort): () => void {
  const step = pullMember(sync, pullChanges)

  return runForPaidMember((current_member) => createPuller(step, current_member), sync.onSent)
}

export function changePullerPlugin(): Plugin {
  return startWhenDeviceReady(pullForPaidMember)
}
