import type { Plugin } from 'vue'
import { createPuller, type Changes, type PullSource, type WriteRegistry } from '@/sync'
import { memberLoaded } from '@/api/members'
import { sessionEvents } from '@/stores/session'
import { startWhenDeviceReady } from './device-ready'
import { usePaidMemberId } from './paid-member'

function pullForPaidMember(changes: Changes, writes: WriteRegistry): () => void {
  const paid_member_id = usePaidMemberId()
  const source: PullSource = {
    pull: (member_id, still_current) => changes.pull(member_id, writes, still_current)
  }
  const puller = createPuller(source, () => paid_member_id.value)
  const kick = () => void puller.kick()

  const unsubscribes = [
    changes.onSent(kick),
    sessionEvents.signedIn.on(kick),
    memberLoaded.on(kick)
  ]

  kick()

  return () => {
    unsubscribes.forEach((unsubscribe) => unsubscribe())
    puller.stop()
  }
}

export function changePullerPlugin(): Plugin {
  return startWhenDeviceReady(pullForPaidMember)
}
