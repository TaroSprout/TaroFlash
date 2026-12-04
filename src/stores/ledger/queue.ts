import { computed, onScopeDispose } from 'vue'
import { usePaperclipStore } from '@/stores/paperclips'
import { useMutationQueue, type MutationQueue, type MutationQueueOptions } from '@/stores/outbox'
import { useLedgerLane } from './lane'

type LedgerQueueOptions<Entry, Vars> = Omit<MutationQueueOptions<Entry, Vars>, 'run'> & {
  pending: (unsynced: readonly Entry[]) => number
}

export function useLedgerQueue<Entry, Vars>(
  options: LedgerQueueOptions<Entry, Vars>
): MutationQueue<Entry> {
  const lane = useLedgerLane()
  const queue = useMutationQueue({ ...options, run: lane.run })
  const pending = computed(() => options.pending(queue.unsynced.value))

  const removeContribution = usePaperclipStore().contribute({ pending, in_flight: queue.in_flight })

  onScopeDispose(removeContribution)

  return queue
}
