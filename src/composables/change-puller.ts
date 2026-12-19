import type { Plugin } from 'vue'
import { pullChanges } from '@/api/changes'
import { createPuller, pullMember, type Changes } from '@/sync'
import { startWhenDeviceReady } from './device-ready'
import { runForPaidMember } from './paid-member'

function pullForPaidMember(changes: Changes): () => void {
  const step = pullMember(changes, pullChanges)

  return runForPaidMember((current_member) => createPuller(step, current_member), changes.onSent)
}

export function changePullerPlugin(): Plugin {
  return startWhenDeviceReady(pullForPaidMember)
}
