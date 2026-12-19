import type { Plugin } from 'vue'
import { createSender, type Changes } from '@/sync'
import { memberLoaded } from '@/api/members'
import { sessionEvents } from '@/stores/session'
import { startWhenDeviceReady } from './device-ready'
import { usePaidMemberId } from './paid-member'

function sendForPaidMember(changes: Changes): () => void {
  const paid_member_id = usePaidMemberId()
  const sender = createSender(changes, () => paid_member_id.value)
  const kick = () => void sender.kick()

  const unsubscribes = [
    changes.onLogged(kick),
    sessionEvents.signedIn.on(kick),
    memberLoaded.on(kick)
  ]

  kick()

  return () => {
    unsubscribes.forEach((unsubscribe) => unsubscribe())
    sender.stop()
  }
}

export function changeSenderPlugin(): Plugin {
  return startWhenDeviceReady(sendForPaidMember)
}
