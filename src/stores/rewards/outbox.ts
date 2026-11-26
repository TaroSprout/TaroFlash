import { computed, onScopeDispose, shallowRef } from 'vue'
import { MAX_EVENTS, type RewardEvent } from '@shared/rewards'
import { createRetryTimer } from '@/utils/retry/backoff'

type Send = (batch: RewardEvent[]) => Promise<void>

type OutboxOptions = {
  unsent: () => RewardEvent[]
  send: Send
  session: () => AbortSignal
}

const RETRY_TRIGGERS = ['online', 'focus'] as const

async function sendBatch(send: Send, batch: RewardEvent[]): Promise<boolean> {
  if (batch.length === 0) return true

  try {
    await send(batch)
  } catch {
    return false
  }

  return true
}

export function useRewardOutbox({ unsent, send, session }: OutboxOptions) {
  const retry = createRetryTimer(flush)

  const retry_batch = shallowRef<RewardEvent[] | null>(null)

  let in_flight: Promise<boolean> | null = null
  let drained: Array<() => void> = []

  const in_doubt = computed(() => retry_batch.value !== null)

  for (const trigger of RETRY_TRIGGERS) window.addEventListener(trigger, retryNow)

  onScopeDispose(stopListening)

  function flush(): Promise<boolean> {
    retry.cancel()
    in_flight ??= sendNext()

    return in_flight
  }

  function drain(): Promise<void> {
    if (unsent().length === 0) return Promise.resolve()

    const idle = new Promise<void>((resolve) => drained.push(resolve))
    void flush()

    return idle
  }

  function reset(): void {
    in_flight = null
    retry_batch.value = null
    retry.reset()
    release()
  }

  async function sendNext(): Promise<boolean> {
    const signal = session()
    const batch = retry_batch.value ?? unsent().slice(0, MAX_EVENTS)
    const sent = await sendBatch(send, batch)

    if (signal.aborted) return sent

    in_flight = null
    retry_batch.value = sent ? null : batch
    settle(sent, batch.length)

    return sent
  }

  function settle(sent: boolean, batch_size: number): void {
    if (!sent) return stall()

    retry.reset()

    if (batch_size > 0) return void flush()

    release()
  }

  function stall(): void {
    retry.schedule()
    release()
  }

  function release(): void {
    const waiting = drained
    drained = []

    for (const resolve of waiting) resolve()
  }

  function retryNow(): void {
    if (retry_batch.value) void flush()
  }

  function stopListening(): void {
    for (const trigger of RETRY_TRIGGERS) window.removeEventListener(trigger, retryNow)
  }

  return { in_doubt, flush, drain, reset }
}
