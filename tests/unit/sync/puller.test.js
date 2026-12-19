import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { warnMock } = vi.hoisted(() => ({ warnMock: vi.fn() }))

vi.mock('@/utils/logger', () => ({ default: { warn: warnMock, error: vi.fn() } }))

import { createPuller, PULL_INTERVAL_MS } from '@/sync'
import { firstArgs, holdOnce } from '@tests/helpers/spies.js'
import { setDocumentVisibility } from '@tests/helpers/visibility.js'

const CAUGHT_UP = { status: 'caught_up', tables: [] }
const NEEDS_UPDATE = { status: 'needs_update', tables: [] }
const FIRST_BACKOFF_MS = 2_000

let source
let target
let is_online
let current
let puller

function deferredPull() {
  return holdOnce(source.pull, () => CAUGHT_UP)
}

function failNextPull() {
  source.pull.mockRejectedValueOnce(new Error('network'))
}

function settle() {
  return vi.advanceTimersByTimeAsync(0)
}

function pulledMembers() {
  return firstArgs(source.pull)
}

beforeEach(() => {
  vi.useFakeTimers()
  source = { pull: vi.fn(async () => CAUGHT_UP) }
  target = new EventTarget()
  is_online = true
  current = 'member-a'
  warnMock.mockClear()
  puller = createPuller(source, () => current, { target, online: () => is_online })
})

afterEach(() => {
  puller.stop()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('pulling', () => {
  test('a kick pulls the current member with a still-current check bound to them', async () => {
    await puller.kick()

    expect(pulledMembers()).toEqual(['member-a'])

    const still_current = source.pull.mock.calls[0][1]
    expect(still_current()).toBe(true)

    current = 'member-b'
    expect(still_current()).toBe(false)
  })

  test('with no member, a kick pulls nothing', async () => {
    current = null

    await puller.kick()

    expect(source.pull).not.toHaveBeenCalled()
  })

  test('kicks during a pull merge into one more pull after it', async () => {
    const release = deferredPull()

    void puller.kick()
    void puller.kick()
    void puller.kick()
    await settle()
    release()
    await settle()

    expect(source.pull).toHaveBeenCalledTimes(2)
  })

  test('a member change mid-pull pulls again for the new member', async () => {
    const release = deferredPull()

    void puller.kick()
    await settle()
    current = 'member-b'
    release()
    await settle()

    expect(pulledMembers()).toEqual(['member-a', 'member-b'])
  })
})

describe('failing', () => {
  test('a failed pull waits out the backoff before trying again', async () => {
    failNextPull()

    await puller.kick()
    await vi.advanceTimersByTimeAsync(FIRST_BACKOFF_MS - 1)
    expect(source.pull).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(1)
    expect(source.pull).toHaveBeenCalledTimes(2)
  })

  test.each(['focus', 'online'])('a failed pull retries on %s', async (trigger) => {
    failNextPull()

    await puller.kick()
    target.dispatchEvent(new Event(trigger))
    await settle()

    expect(source.pull).toHaveBeenCalledTimes(2)
  })

  test('a pull that succeeds after a failure clears the backoff', async () => {
    failNextPull()
    await puller.kick()
    await vi.advanceTimersByTimeAsync(FIRST_BACKOFF_MS)

    failNextPull()
    await puller.kick()
    await vi.advanceTimersByTimeAsync(FIRST_BACKOFF_MS)

    expect(source.pull).toHaveBeenCalledTimes(4)
  })
})

describe('needing an update', () => {
  test('stops pulling that member and logs once', async () => {
    source.pull.mockResolvedValueOnce(NEEDS_UPDATE)

    await puller.kick()
    await puller.kick()
    await vi.advanceTimersByTimeAsync(PULL_INTERVAL_MS)

    expect(source.pull).toHaveBeenCalledOnce()
    expect(warnMock).toHaveBeenCalledOnce()
  })

  test('a different member still pulls', async () => {
    source.pull.mockResolvedValueOnce(NEEDS_UPDATE)
    await puller.kick()

    current = 'member-b'
    await puller.kick()

    expect(pulledMembers()).toEqual(['member-a', 'member-b'])
  })
})

describe('triggers', () => {
  test('each interval pulls again', async () => {
    await vi.advanceTimersByTimeAsync(PULL_INTERVAL_MS)
    await vi.advanceTimersByTimeAsync(PULL_INTERVAL_MS)

    expect(source.pull).toHaveBeenCalledTimes(2)
  })

  test('returning to the foreground pulls; going to the background does not', async () => {
    setDocumentVisibility('hidden')
    await settle()
    expect(source.pull).not.toHaveBeenCalled()

    setDocumentVisibility('visible')
    await settle()
    expect(source.pull).toHaveBeenCalledOnce()
  })

  test('coming back online pulls straight away, even with no failure', async () => {
    target.dispatchEvent(new Event('online'))
    await settle()

    expect(source.pull).toHaveBeenCalledOnce()
  })
})

describe('offline', () => {
  test('no trigger pulls and nothing enters backoff', async () => {
    is_online = false

    await puller.kick()
    setDocumentVisibility('visible')
    await vi.advanceTimersByTimeAsync(PULL_INTERVAL_MS)

    expect(source.pull).not.toHaveBeenCalled()
  })

  test('a pull that fails because the connection dropped enters no backoff', async () => {
    source.pull.mockImplementationOnce(async () => {
      is_online = false
      throw new Error('network')
    })

    await puller.kick()
    is_online = true
    target.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(FIRST_BACKOFF_MS)

    expect(source.pull).toHaveBeenCalledOnce()
  })

  test('a pull queued mid-pull does not start once the connection drops', async () => {
    const release = deferredPull()

    void puller.kick()
    void puller.kick()
    await settle()
    is_online = false
    release()
    await settle()

    expect(source.pull).toHaveBeenCalledOnce()
  })
})

describe('stopping', () => {
  test('the interval, foreground and online triggers stop pulling', async () => {
    const remove = vi.spyOn(target, 'removeEventListener')
    const remove_visibility = vi.spyOn(document, 'removeEventListener')

    puller.stop()
    await vi.advanceTimersByTimeAsync(PULL_INTERVAL_MS)
    setDocumentVisibility('visible')
    target.dispatchEvent(new Event('online'))
    await settle()

    expect(source.pull).not.toHaveBeenCalled()
    expect(remove).toHaveBeenCalledWith('online', expect.any(Function))
    expect(remove_visibility).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
  })
})
