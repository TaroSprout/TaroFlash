import { onScopeDispose } from 'vue'
import { MAX_EVENTS, type RewardEvent } from '@shared/rewards'
import { createRetryTimer } from '@/utils/retry/backoff'

type Send = (batch: RewardEvent[]) => Promise<void>

type OutboxOptions = {
  unsent: () => RewardEvent[]
  send: Send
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

export function useRewardOutbox({ unsent, send }: OutboxOptions) {
  const retry = createRetryTimer(flush)

  let generation = 0
  let in_flight: Promise<boolean> | null = null
  let retry_batch: RewardEvent[] | null = null
  let drained: Array<() => void> = []

  for (const trigger of RETRY_TRIGGERS) window.addEventListener(trigger, retryNow)

  onScopeDispose(stopListening)

  function flush(): Promise<boolean> {
    retry.cancel()
    in_flight ??= sendNext(generation)

    return in_flight
  }

  function drain(): Promise<void> {
    if (unsent().length === 0) return Promise.resolve()

    const idle = new Promise<void>((resolve) => drained.push(resolve))
    void flush()

    return idle
  }

  function reset(): void {
    generation++
    in_flight = null
    retry_batch = null
    retry.reset()
    release()
  }

  async function sendNext(started: number): Promise<boolean> {
    const batch = retry_batch ?? unsent().slice(0, MAX_EVENTS)
    const sent = await sendBatch(send, batch)

    if (started !== generation) return sent

    in_flight = null
    retry_batch = sent ? null : batch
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
    if (retry_batch) void flush()
  }

  function stopListening(): void {
    for (const trigger of RETRY_TRIGGERS) window.removeEventListener(trigger, retryNow)
  }

  return { flush, drain, reset }
}
