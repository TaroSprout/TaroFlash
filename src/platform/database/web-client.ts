import { fromPayload } from './errors'
import type { Connection, Reply, RequestBody, Row, SqlValue, Success } from './types'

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
  let ended: Error | null = null
  let closing: Promise<void> | null = null

  worker.onmessage = (event: MessageEvent<Reply>) => settle(pending, event.data)
  worker.onerror = (event) => {
    ended = new Error(event.message || 'Database worker failed')
    rejectAll(pending, ended)
  }

  function send(body: RequestBody): Promise<Success> {
    if (ended) return Promise.reject(ended)

    const id = ++last_id

    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      worker.postMessage({ ...body, id })
    })
  }

  async function shutDown() {
    try {
      await send({ op: 'close' })
    } finally {
      ended ??= new Error('Database is closed')
      worker.terminate()
      rejectAll(pending, ended)
    }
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
      return (reply.rows ?? []) as Row[]
    },
    values: async (sql, params) => {
      const reply = await send({ op: 'values', sql, params })
      return (reply.rows ?? []) as SqlValue[][]
    },
    close: () => {
      closing ??= shutDown()

      return closing
    }
  }
}
