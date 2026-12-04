import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, effectScope, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada, useMutation } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'

const { shared, sendMock } = vi.hoisted(() => ({
  shared: {},
  sendMock: vi.fn()
}))

vi.mock('@/stores/session', async () => {
  const { createEventHook } = await import('@/utils/event-hook')
  shared.events = {
    signedIn: createEventHook(),
    signingOut: createEventHook(),
    reset: createEventHook(),
    newAccount: createEventHook()
  }
  shared.session = reactive({ user: undefined })

  return { sessionEvents: shared.events, useSessionStore: () => shared.session }
})

import { useSyncQueue } from '@/stores/outbox'

function deferred() {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function fakeMutation(synced) {
  return useMutation({ mutation: sendMock, onSuccess: (_, { batch }) => synced(batch) })
}

describe('useSyncQueue', () => {
  let app
  let scope
  let queue
  let onReset

  function start(options = {}) {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    onReset = vi.fn()
    scope = effectScope()
    queue = app.runWithContext(() =>
      scope.run(() =>
        useSyncQueue({
          mutation: fakeMutation,
          vars: (member_id, batch) => ({ member_id, batch }),
          onReset,
          ...options
        })
      )
    )
  }

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    shared.session.user = { id: 'm1' }
    sendMock.mockReset().mockResolvedValue(undefined)
  })

  afterEach(() => {
    scope?.stop()
    app?.unmount()
    scope = undefined
    app = undefined
    vi.useRealTimers()
  })

  test('sends the entry with the member id and clears it once synced', async () => {
    start()
    const entry = { keys: ['new_card'] }

    queue.enqueue(entry)
    await settle()

    expect(sendMock.mock.calls[0][0]).toEqual({ member_id: 'm1', batch: [entry] })
    expect(queue.unsynced.value).toEqual([])
  })

  test('sends through the given run', async () => {
    const run = vi.fn((task) => task())
    start({ run })

    queue.enqueue({ keys: [] })
    await settle()

    expect(run).toHaveBeenCalledOnce()
    expect(sendMock).toHaveBeenCalledOnce()
  })

  test('with no member, keeps the entry queued and in doubt', async () => {
    start()
    shared.session.user = undefined
    const entry = { keys: [] }

    queue.enqueue(entry)
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
    expect(queue.unsynced.value).toEqual([entry])
    expect(queue.in_flight()).toBe(true)
  })

  test('sends unsent entries on sign-out', async () => {
    start()
    const send = deferred()
    sendMock.mockReturnValueOnce(send.promise)
    queue.enqueue({ keys: [] })
    const done = vi.fn()

    shared.events.signingOut.emit().then(done)
    await settle()
    expect(done).not.toHaveBeenCalled()

    send.resolve()
    await settle()

    expect(done).toHaveBeenCalledOnce()
  })

  test('reset drops unsynced entries and runs onReset', async () => {
    start()
    sendMock.mockReturnValue(deferred().promise)
    queue.enqueue({ keys: [] })

    shared.events.reset.emit()

    expect(queue.unsynced.value).toEqual([])
    expect(onReset).toHaveBeenCalledOnce()
  })
})
