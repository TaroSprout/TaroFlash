import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'

const { shared } = vi.hoisted(() => ({ shared: {} }))

vi.mock('@/stores/session', async () => {
  const { createEventHook } = await import('@/utils/event-hook')
  shared.events = {
    signedIn: createEventHook(),
    signingOut: createEventHook(),
    reset: createEventHook(),
    newAccount: createEventHook()
  }
  shared.session = reactive({ user: undefined, ensureResolved: async () => true })

  return { sessionEvents: shared.events, useSessionStore: () => shared.session }
})

import { useSyncEngine } from '@/stores/sync'

function parse(stored) {
  return typeof stored?.id === 'string' ? { id: stored.id } : undefined
}

function fakeDomain(name) {
  const send = vi.fn((pending) => Promise.resolve({ run: pending, reply: pending.length }))

  return {
    name,
    parse,
    apply: (state, op) => [...state, op.id],
    send,
    adopt: vi.fn()
  }
}

function persist(name, op) {
  localStorage.setItem(`${name}-outbox:m1:${op.id}`, JSON.stringify({ version: 1, seq: 1, op }))
}

function storageEvent(key) {
  window.dispatchEvent(new StorageEvent('storage', { key }))
}

describe('useSyncEngine', () => {
  let engine
  let alpha
  let beta
  let alpha_lane
  let beta_lane

  function start() {
    setActivePinia(createPinia())
    engine = useSyncEngine()
    alpha = fakeDomain('alpha')
    beta = fakeDomain('beta')
    alpha_lane = engine.register(alpha)
    beta_lane = engine.register(beta)
  }

  async function settle() {
    for (let round = 0; round < 5; round++) await flushPromises()
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    localStorage.clear()
    shared.session.user = { id: 'm1' }
    shared.session.ensureResolved = async () => true
  })

  afterEach(() => {
    engine?.$dispose()
    engine = undefined
    vi.useRealTimers()
  })

  test('a failing lane never blocks the other lane from sending', async () => {
    start()
    alpha.send.mockRejectedValue(new Error('offline'))

    alpha_lane.save({ id: 'a1' })
    beta_lane.save({ id: 'b1' })
    await settle()

    expect(alpha_lane.ops.value).toEqual([{ id: 'a1' }])
    expect(beta_lane.ops.value).toEqual([])
    expect(beta.adopt).toHaveBeenCalledWith('m1', 1)
  })

  test('each lane backs off on its own timer', async () => {
    start()
    alpha.send.mockRejectedValueOnce(new Error('offline'))
    beta.send.mockRejectedValueOnce(new Error('offline'))

    alpha_lane.save({ id: 'a1' })
    await settle()
    await vi.advanceTimersByTimeAsync(1_000)
    beta_lane.save({ id: 'b1' })
    await settle()

    await vi.advanceTimersByTimeAsync(1_000)
    expect(alpha.send).toHaveBeenCalledTimes(2)
    expect(beta.send).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1_000)
    expect(beta.send).toHaveBeenCalledTimes(2)
  })

  test('a storage change resyncs only the lane that owns the key, a cleared storage resyncs every lane', async () => {
    start()
    alpha.send.mockReturnValue(Promise.withResolvers().promise)
    beta.send.mockReturnValue(Promise.withResolvers().promise)
    const alpha_resynced = vi.fn()
    const beta_resynced = vi.fn()
    alpha_lane.resynced.on(alpha_resynced)
    beta_lane.resynced.on(beta_resynced)
    alpha_lane.save({ id: 'a1' })
    beta_lane.save({ id: 'b1' })
    await settle()

    localStorage.removeItem('alpha-outbox:m1:a1')
    storageEvent('alpha-outbox:m1:a1')
    await settle()

    expect(alpha_resynced).toHaveBeenCalledOnce()
    expect(beta_resynced).not.toHaveBeenCalled()

    localStorage.clear()
    storageEvent(null)
    await settle()

    expect(beta_resynced).toHaveBeenCalledOnce()
  })

  test('sign-out waits for every lane to drain', async () => {
    start()
    const alpha_send = Promise.withResolvers()
    const beta_send = Promise.withResolvers()
    alpha.send.mockReturnValueOnce(alpha_send.promise)
    beta.send.mockReturnValueOnce(beta_send.promise)
    alpha_lane.save({ id: 'a1' })
    beta_lane.save({ id: 'b1' })
    const done = vi.fn()

    shared.events.signingOut.emit().then(done)
    alpha_send.resolve({ run: [{ id: 'a1' }], reply: 1 })
    await settle()
    expect(done).not.toHaveBeenCalled()

    beta_send.resolve({ run: [{ id: 'b1' }], reply: 1 })
    await settle()
    expect(done).toHaveBeenCalledOnce()
  })

  test('a reset resets every lane', async () => {
    start()
    alpha.send.mockRejectedValueOnce(new Error('offline'))
    beta.send.mockRejectedValueOnce(new Error('offline'))
    alpha_lane.save({ id: 'a1' })
    beta_lane.save({ id: 'b1' })
    await settle()

    shared.session.user = undefined
    shared.events.reset.emit()

    expect(alpha_lane.in_flight()).toBe(false)
    expect(beta_lane.in_flight()).toBe(false)
  })

  test('signing in flushes every lane', async () => {
    shared.session.user = undefined
    start()
    await settle()

    persist('alpha', { id: 'a1' })
    persist('beta', { id: 'b1' })
    shared.session.user = { id: 'm1' }
    shared.events.signedIn.emit()
    await settle()

    expect(alpha.send).toHaveBeenCalledWith([{ id: 'a1' }])
    expect(beta.send).toHaveBeenCalledWith([{ id: 'b1' }])
  })

  test('registering a name twice returns the same lane', () => {
    start()

    expect(engine.register(fakeDomain('alpha'))).toBe(alpha_lane)
  })

  test('registering on a disposed engine throws', () => {
    start()
    const disposed = engine
    disposed.$dispose()

    expect(() => disposed.register(fakeDomain('gamma'))).toThrow('gamma')
  })

  test('fold applies the lane ops over a base', () => {
    start()
    alpha.send.mockReturnValue(Promise.withResolvers().promise)

    alpha_lane.save({ id: 'a1' })
    alpha_lane.save({ id: 'a2' })

    expect(alpha_lane.fold(['base'])).toEqual(['base', 'a1', 'a2'])
  })
})
