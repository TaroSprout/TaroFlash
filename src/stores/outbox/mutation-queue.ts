import { onScopeDispose, shallowRef, type Ref, type ShallowRef } from 'vue'
import { sessionEvents } from '@/stores/session'
import { useSyncQueue } from './sync-queue'

type SyncMutation<Entry, Vars> = (synced: (batch: Entry[]) => void) => {
  isLoading: Ref<boolean>
  mutateAsync: (vars: Vars) => Promise<unknown>
}

type Runner = <Result>(task: () => Promise<Result>) => Promise<Result>

export type MutationQueueOptions<Entry, Vars> = {
  mutation: SyncMutation<Entry, Vars>
  vars: (member_id: string, batch: Entry[]) => Vars
  run?: Runner
  onReset?: () => void
}

export type MutationQueue<Entry> = {
  unsynced: Readonly<ShallowRef<readonly Entry[]>>
  in_flight: () => boolean
  enqueue: (entry: Entry) => void
}

const runNow: Runner = (task) => task()

export function useMutationQueue<Entry, Vars>(
  options: MutationQueueOptions<Entry, Vars>
): MutationQueue<Entry> {
  const run = options.run ?? runNow
  const unsynced = shallowRef<Entry[]>([])
  const mutation = options.mutation(synced)
  const queue = useSyncQueue({ entries: () => unsynced.value, send })

  const removeResetHandler = sessionEvents.reset.on(reset)

  onScopeDispose(removeResetHandler)

  function enqueue(entry: Entry): void {
    unsynced.value = [...unsynced.value, entry]
    queue.flush()
  }

  function synced(batch: Entry[]): void {
    const sent = new Set(batch)

    unsynced.value = unsynced.value.filter((entry) => !sent.has(entry))
  }

  async function send(member_id: string, batch: Entry[]): Promise<void> {
    const payload = options.vars(member_id, batch)

    await run(() => mutation.mutateAsync(payload))
  }

  function reset(): void {
    unsynced.value = []
    options.onReset?.()
  }

  return { unsynced, in_flight: queue.in_flight, enqueue }
}
