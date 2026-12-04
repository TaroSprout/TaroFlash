import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, effectScope, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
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

describe('useSyncQueue', () => {
  let app
  let scope
  let queue
  let entries

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.mount(document.createElement('div'))
    entries = []
    scope = effectScope()
    queue = app.runWithContext(() =>
      scope.run(() => useSyncQueue({ entries: () => entries, send: sendMock }))
    )
  }

  function enqueue(entry) {
    entries = [...entries, entry]
    queue.flush()
  }

  function dropOnSend() {
    sendMock.mockImplementation(async (_, batch) => {
      entries = entries.filter((entry) => !batch.includes(entry))
    })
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

  test('sends the entries with the member id', async () => {
    start()
    dropOnSend()
    const entry = { keys: ['new_card'] }

    enqueue(entry)
    await settle()

    expect(sendMock).toHaveBeenCalledOnce()
    expect(sendMock).toHaveBeenCalledWith('m1', [entry])
  })

  test('keeps sending while the accessor still has entries', async () => {
    start()
    const first = { keys: [] }
    const second = { keys: ['long_held'] }
    sendMock.mockImplementation(async (_, batch) => {
      entries = entries.filter((entry) => entry !== batch[0])
    })
    entries = [first, second]

    queue.flush()
    await settle()

    expect(sendMock.mock.calls.map(([, batch]) => batch[0])).toEqual([first, second])
  })

  test('is in flight while a send is loading', async () => {
    start()
    const send = deferred()
    sendMock.mockReturnValueOnce(send.promise)

    enqueue({ keys: [] })
    await settle()
    expect(queue.in_flight()).toBe(true)

    entries = []
    send.resolve()
    await settle()

    expect(queue.in_flight()).toBe(false)
  })

  test('with no member, sends nothing and stays in doubt', async () => {
    start()
    shared.session.user = undefined

    enqueue({ keys: [] })
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
    expect(queue.in_flight()).toBe(true)
  })

  test('a failed send leaves the queue in doubt', async () => {
    start()
    sendMock.mockRejectedValueOnce(new Error('down'))

    enqueue({ keys: [] })
    await settle()

    expect(queue.in_flight()).toBe(true)
  })

  test('sends unsent entries on sign-out', async () => {
    start()
    const send = deferred()
    sendMock.mockReturnValueOnce(send.promise)
    enqueue({ keys: [] })
    const done = vi.fn()

    shared.events.signingOut.emit().then(done)
    await settle()
    expect(done).not.toHaveBeenCalled()

    entries = []
    send.resolve()
    await settle()

    expect(done).toHaveBeenCalledOnce()
  })

  test('reset clears the doubt a failed send left', async () => {
    start()
    sendMock.mockRejectedValueOnce(new Error('down'))
    enqueue({ keys: [] })
    await settle()

    shared.events.reset.emit()

    expect(queue.in_flight()).toBe(false)
  })
})
