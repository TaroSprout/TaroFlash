import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'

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
import { webStorage } from '@/stores/sync/device-storage'
import { clearDeviceStorage, trackDeviceStorage } from '@tests/helpers/device-storage'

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
  return webStorage.set(`${name}-outbox:m1:${op.id}`, JSON.stringify({ version: 1, seq: 1, op }))
}

describe('useSyncEngine', () => {
  let engine
  let alpha
  let beta
  let alpha_lane
  let beta_lane
  let storage

  function start() {
    setActivePinia(createPinia())
    engine = useSyncEngine()
    alpha = fakeDomain('alpha')
    beta = fakeDomain('beta')
    alpha_lane = engine.register(alpha)
    beta_lane = engine.register(beta)
  }

  function settle() {
    return storage.settled()
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    await clearDeviceStorage()
    storage = trackDeviceStorage()
    shared.session.user = { id: 'm1' }
    shared.session.ensureResolved = async () => true
  })

  afterEach(async () => {
    await storage.settled()
    engine?.$dispose()
    engine = undefined
    vi.useRealTimers()
    vi.restoreAllMocks()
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

    await webStorage.remove('alpha-outbox:m1:a1')
    storage.otherTabWrote('alpha-outbox:m1:a1')
    await settle()

    expect(alpha_resynced).toHaveBeenCalledOnce()
    expect(beta_resynced).not.toHaveBeenCalled()

    await clearDeviceStorage()
    storage.otherTabWrote(null)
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

    await persist('alpha', { id: 'a1' })
    await persist('beta', { id: 'b1' })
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

  test('save resolves only once the op is in device storage', async () => {
    start()
    alpha.send.mockReturnValue(Promise.withResolvers().promise)
    const write = Promise.withResolvers()
    const set = webStorage.set
    vi.spyOn(webStorage, 'set').mockImplementationOnce(async (...args) => {
      await write.promise

      return set(...args)
    })
    const saved = vi.fn()

    alpha_lane.save({ id: 'a1' }).then(saved)
    await vi.advanceTimersByTimeAsync(0)

    expect(saved).not.toHaveBeenCalled()
    expect(await webStorage.get('alpha-outbox:m1:a1')).toBeNull()

    write.resolve()
    await settle()

    expect(saved).toHaveBeenCalledOnce()
    expect(await webStorage.get('alpha-outbox:m1:a1')).not.toBeNull()
  })

  test('fold applies the lane ops over a base', () => {
    start()
    alpha.send.mockReturnValue(Promise.withResolvers().promise)

    alpha_lane.save({ id: 'a1' })
    alpha_lane.save({ id: 'a2' })

    expect(alpha_lane.fold(['base'])).toEqual(['base', 'a1', 'a2'])
  })
})
