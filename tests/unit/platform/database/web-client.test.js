import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { workerConnection } from '@/platform/database/web-client'
import { DatabaseBusyError, DatabaseNewerThanAppError } from '@/platform/database'
import { pluck } from '@tests/helpers/pluck'
import { firstArgs } from '@tests/helpers/spies.js'

const fake = vi.hoisted(() => ({ workers: [], fail_open: false, user_version: 0 }))

const fakeReply = vi.hoisted(() => (request) => {
  if (request.op === 'open' && fake.fail_open)
    return { id: request.id, ok: false, error: { name: 'Error', message: 'no opfs' } }
  if (request.op === 'all')
    return { id: request.id, ok: true, rows: [{ user_version: fake.user_version }] }
  return { id: request.id, ok: true }
})

vi.mock('@/platform/database/worker.ts?worker', () => ({
  default: class {
    constructor() {
      this.postMessage = vi.fn((request) => {
        const reply = fakeReply(request)
        queueMicrotask(() => this.onmessage({ data: reply }))
      })
      this.terminate = vi.fn()
      fake.workers.push(this)
    }
  }
}))

function fakeWorker() {
  return { postMessage: vi.fn(), terminate: vi.fn(), onmessage: null, onerror: null }
}

function reply(worker, data) {
  worker.onmessage({ data })
}

function sentIds(worker) {
  return pluck(firstArgs(worker.postMessage), 'id')
}

afterEach(() => {
  fake.workers = []
  fake.fail_open = false
  fake.user_version = 0
})

describe('reply matching', () => {
  test('out-of-order replies resolve the right callers', async () => {
    const worker = fakeWorker()
    const connection = workerConnection(worker, 'notes')

    const first = connection.all('select 1', [])
    const second = connection.all('select 2', [])
    const [first_id, second_id] = sentIds(worker)
    reply(worker, { id: second_id, ok: true, rows: [{ n: 2 }] })
    reply(worker, { id: first_id, ok: true, rows: [{ n: 1 }] })

    expect(await first).toEqual([{ n: 1 }])
    expect(await second).toEqual([{ n: 2 }])
  })
})

describe('error relay', () => {
  test('a failed reply rejects with its message', async () => {
    const worker = fakeWorker()
    const connection = workerConnection(worker, 'notes')

    const result = connection.run('bad sql', [])
    const [id] = sentIds(worker)
    reply(worker, { id, ok: false, error: { name: 'Error', message: 'syntax error' } })

    await expect(result).rejects.toThrow('syntax error')
  })

  test('a busy reply rejects with a DatabaseBusyError', async () => {
    const worker = fakeWorker()
    const connection = workerConnection(worker, 'notes')

    const result = connection.open()
    const [id] = sentIds(worker)
    reply(worker, { id, ok: false, error: { name: 'DatabaseBusyError', message: 'busy' } })

    await expect(result).rejects.toBeInstanceOf(DatabaseBusyError)
  })

  test('a worker error rejects every pending call', async () => {
    const worker = fakeWorker()
    const connection = workerConnection(worker, 'notes')

    const first = connection.run('select 1', [])
    const second = connection.all('select 2', [])
    worker.onerror({ message: 'worker crashed' })

    await expect(first).rejects.toThrow('worker crashed')
    await expect(second).rejects.toThrow('worker crashed')
  })
})

describe('openDatabase', () => {
  test('terminates the worker when open fails', async () => {
    fake.fail_open = true
    const { openDatabase } = await import('@/platform/database')

    await expect(openDatabase('notes', [])).rejects.toThrow('no opfs')
    expect(fake.workers[0].terminate).toHaveBeenCalledTimes(1)
  })

  test('keeps the worker running when open succeeds', async () => {
    const { openDatabase } = await import('@/platform/database')

    await openDatabase('notes', [])

    expect(fake.workers[0].terminate).not.toHaveBeenCalled()
  })

  test('closes the worker when the upgrade fails', async () => {
    fake.user_version = 3
    const { openDatabase } = await import('@/platform/database')

    await expect(openDatabase('notes', [])).rejects.toBeInstanceOf(DatabaseNewerThanAppError)
    expect(fake.workers[0].terminate).toHaveBeenCalledTimes(1)
  })
})

describe('close', () => {
  test('a call after close rejects instead of hanging', async () => {
    const worker = fakeWorker()
    const connection = workerConnection(worker, 'notes')

    const closed = connection.close()
    const [id] = sentIds(worker)
    reply(worker, { id, ok: true })
    await closed

    await expect(connection.all('select 1', [])).rejects.toThrow('Database is closed')
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })

  test('closing twice settles both and terminates once', async () => {
    const worker = fakeWorker()
    const connection = workerConnection(worker, 'notes')

    const first = connection.close()
    const second = connection.close()
    const [id] = sentIds(worker)
    reply(worker, { id, ok: true })

    await Promise.all([first, second])
    expect(sentIds(worker)).toHaveLength(1)
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })

  test('a call still waiting when the worker closes is rejected', async () => {
    const worker = fakeWorker()
    const connection = workerConnection(worker, 'notes')

    const waiting = connection.all('select 1', [])
    const closed = connection.close()
    const [, close_id] = sentIds(worker)
    reply(worker, { id: close_id, ok: true })
    await closed

    await expect(waiting).rejects.toThrow('Database is closed')
  })
})
