import { computed, onScopeDispose, shallowRef, type Ref, type ShallowRef } from 'vue'
import { usePaperclipStore } from '@/stores/paperclips'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { createSessionToken, useOutbox } from '@/stores/outbox'
import { useLedgerLane } from './lane'

type LedgerMutation<Entry, Vars> = (synced: (batch: Entry[]) => void) => {
  isLoading: Ref<boolean>
  mutateAsync: (vars: Vars) => Promise<unknown>
}

type LedgerQueueOptions<Entry, Vars> = {
  mutation: LedgerMutation<Entry, Vars>
  vars: (member_id: string, batch: Entry[]) => Vars
  pending?: (unsynced: readonly Entry[]) => number
  onReset?: () => void
}

type LedgerQueue<Entry> = {
  unsynced: Readonly<ShallowRef<readonly Entry[]>>
  in_flight: () => boolean
  enqueue: (entry: Entry) => void
}

const SIGNED_OUT = new Error('signed_out')

export function useLedgerQueue<Entry, Vars>(
  options: LedgerQueueOptions<Entry, Vars>
): LedgerQueue<Entry> {
  const session = useSessionStore()
  const lane = useLedgerLane()
  const token = createSessionToken()
  const unsynced = shallowRef<Entry[]>([])
  const mutation = options.mutation(synced)
  const outbox = useOutbox({ unsent: () => unsynced.value, send, session: token.signal })

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  if (options.pending) contributePending(options.pending)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function contributePending(pendingOf: (unsynced: readonly Entry[]) => number): void {
    const pending = computed(() => pendingOf(unsynced.value))
    const removeContribution = usePaperclipStore().contribute({ pending, in_flight })

    onScopeDispose(removeContribution)
  }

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

    await lane.run(() => mutation.mutateAsync(payload))
  }

  function reset(): void {
    token.renew()
    unsynced.value = []
    options.onReset?.()
    outbox.reset()
  }

  return { unsynced, in_flight, enqueue }
}
