import type { Plugin } from 'vue'
import { createPuller, type Changes, type PullSource, type WriteRegistry } from '@/sync'
import { startWhenDeviceReady } from './device-ready'
import { runForPaidMember } from './paid-member'

function pullForPaidMember(changes: Changes, writes: WriteRegistry): () => void {
  const source: PullSource = {
    pull: (member_id, still_current) => changes.pull(member_id, writes, still_current)
  }

  return runForPaidMember((current_member) => createPuller(source, current_member), changes.onSent)
}

export function changePullerPlugin(): Plugin {
  return startWhenDeviceReady(pullForPaidMember)
}
