import { onScopeDispose, shallowRef } from 'vue'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useOutbox } from './outbox'
import { createSessionToken } from './session-token'

export type SyncQueueOptions<Entry> = {
  entries: () => Entry[]
  send: (member_id: string, batch: Entry[]) => Promise<void>
}

export type SyncQueue = {
  in_flight: () => boolean
  flush: () => void
}

const SIGNED_OUT = new Error('signed_out')

export function useSyncQueue<Entry>(options: SyncQueueOptions<Entry>): SyncQueue {
  const session = useSessionStore()
  const token = createSessionToken()
  const sending = shallowRef(false)
  const outbox = useOutbox({ unsent: options.entries, send, session: token.signal })

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function in_flight(): boolean {
    return sending.value || outbox.in_doubt.value
  }

  function flush(): void {
    void outbox.flush()
  }

  function send(batch: Entry[]): Promise<void> {
    const member_id = session.user?.id

    if (!member_id) throw SIGNED_OUT

    return sendAs(member_id, batch)
  }

  async function sendAs(member_id: string, batch: Entry[]): Promise<void> {
    sending.value = true

    try {
      await options.send(member_id, batch)
    } finally {
      sending.value = false
    }
  }

  function reset(): void {
    token.renew()
    outbox.reset()
  }

  return { in_flight, flush }
}
