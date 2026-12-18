import type { App, Plugin } from 'vue'
import { createSender, type Changes } from '@/sync'
import { memberLoaded } from '@/api/members'
import { sessionEvents } from '@/stores/session'
import { useMemberStore } from '@/stores/member'
import { useDeviceDatabase } from './device-database'

function sendForPaidMember(changes: Changes): () => void {
  const member = useMemberStore()
  const paid_member_id = () => (member.plan === 'paid' ? (member.id ?? null) : null)
  const sender = createSender(changes, paid_member_id)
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

function startSending(app: App, changes: Changes): () => void {
  return app.runWithContext(() => sendForPaidMember(changes))
}

export function changeSenderPlugin(): Plugin {
  return {
    install(app) {
      const { changes, settled } = app.runWithContext(useDeviceDatabase)
      let unmounted = false
      let stopSending = () => {}

      app.onUnmount(() => {
        unmounted = true
        stopSending()
      })

      void settled.then((status) => {
        if (unmounted || status !== 'ready' || !changes.value) return

        stopSending = startSending(app, changes.value)
      })
    }
  }
}
