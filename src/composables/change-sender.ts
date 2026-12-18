import type { App, Plugin } from 'vue'
import { createSender, type Changes } from '@/sync'
import { memberLoaded } from '@/api/members'
import { sessionEvents } from '@/stores/session'
import { useMemberStore } from '@/stores/member'
import { useDeviceDatabase } from './device-database'

function sendForPaidMember(changes: Changes) {
  const member = useMemberStore()
  const paid_member_id = () => (member.plan === 'paid' ? (member.id ?? null) : null)
  const sender = createSender(changes, paid_member_id)
  const kick = () => void sender.kick()

  changes.onLogged(kick)
  sessionEvents.signedIn.on(kick)
  memberLoaded.on(kick)

  kick()
}

function startSending(app: App, changes: Changes) {
  app.runWithContext(() => sendForPaidMember(changes))
}

export function changeSenderPlugin(): Plugin {
  return {
    install(app) {
      const { changes, settled } = app.runWithContext(useDeviceDatabase)

      void settled.then((status) => {
        if (status !== 'ready' || !changes.value) return

        startSending(app, changes.value)
      })
    }
  }
}
