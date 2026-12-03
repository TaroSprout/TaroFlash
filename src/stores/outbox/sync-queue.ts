import { onScopeDispose, shallowRef, type Ref, type ShallowRef } from 'vue'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useOutbox } from './outbox'
import { createSessionToken } from './session-token'

type SyncMutation<Entry, Vars> = (synced: (batch: Entry[]) => void) => {
  isLoading: Ref<boolean>
  mutateAsync: (vars: Vars) => Promise<unknown>
}

type Runner = <Result>(task: () => Promise<Result>) => Promise<Result>

export type SyncQueueOptions<Entry, Vars> = {
  mutation: SyncMutation<Entry, Vars>
  vars: (member_id: string, batch: Entry[]) => Vars
  run?: Runner
  onReset?: () => void
}

export type SyncQueue<Entry> = {
  unsynced: Readonly<ShallowRef<readonly Entry[]>>
  in_flight: () => boolean
  enqueue: (entry: Entry) => void
}

const SIGNED_OUT = new Error('signed_out')

const runNow: Runner = (task) => task()

export function useSyncQueue<Entry, Vars>(
  options: SyncQueueOptions<Entry, Vars>
): SyncQueue<Entry> {
  const session = useSessionStore()
  const run = options.run ?? runNow
  const token = createSessionToken()
  const unsynced = shallowRef<Entry[]>([])
  const mutation = options.mutation(synced)
  const outbox = useOutbox({ unsent: () => unsynced.value, send, session: token.signal })

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function in_flight(): boolean {
    return mutation.isLoading.value || outbox.in_doubt.value
  }

  function enqueue(entry: Entry): void {
    unsynced.value = [...unsynced.value, entry]
    void outbox.flush()
  }

  function synced(batch: Entry[]): void {
    const sent = new Set(batch)

    unsynced.value = unsynced.value.filter((entry) => !sent.has(entry))
  }

  async function send(batch: Entry[]): Promise<void> {
    const member_id = session.user?.id

    if (!member_id) throw SIGNED_OUT

    const payload = options.vars(member_id, batch)

    await run(() => mutation.mutateAsync(payload))
  }

  function reset(): void {
    token.renew()
    unsynced.value = []
    options.onReset?.()
    outbox.reset()
  }

  return { unsynced, in_flight, enqueue }
}
