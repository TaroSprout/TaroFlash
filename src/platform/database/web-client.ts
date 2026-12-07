import { fromPayload } from './errors'
import type { Connection, Reply, RequestBody, Success } from './types'

type Pending = { resolve: (reply: Success) => void; reject: (error: Error) => void }

export type WorkerConnection = Connection & { open(): Promise<void> }

function settle(pending: Map<number, Pending>, reply: Reply) {
  const waiter = pending.get(reply.id)

  if (!waiter) return

  pending.delete(reply.id)

  if (reply.ok) return waiter.resolve(reply)

  const error = fromPayload(reply.error)
  waiter.reject(error)
}

function rejectAll(pending: Map<number, Pending>, error: Error) {
  for (const waiter of pending.values()) waiter.reject(error)
  pending.clear()
}

export function workerConnection(worker: Worker, name: string): WorkerConnection {
  const pending = new Map<number, Pending>()
  let last_id = 0
  let crashed: Error | null = null

  worker.onmessage = (event: MessageEvent<Reply>) => settle(pending, event.data)
  worker.onerror = (event) => {
    crashed = new Error(event.message || 'Database worker failed')
    rejectAll(pending, crashed)
  }

  function send(body: RequestBody): Promise<Success> {
    if (crashed) return Promise.reject(crashed)

    const id = ++last_id
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      worker.postMessage({ ...body, id })
    })
  }

  return {
    open: async () => {
      await send({ op: 'open', name })
    },
    run: async (sql, params) => {
      await send({ op: 'run', sql, params })
    },
    all: async (sql, params) => {
      const reply = await send({ op: 'all', sql, params })
      return reply.rows ?? []
    },
    close: async () => {
      await send({ op: 'close' })
      worker.terminate()
    }
  }
}
