import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

const { loggerErrorMock } = vi.hoisted(() => ({ loggerErrorMock: vi.fn() }))

vi.mock('@/stores/member', async () => {
  const { reactive: toReactive } = await import('vue')
  const store = toReactive({ id: 'member-a' })
  return { useMemberStore: () => store, memberState: store }
})
vi.mock('@/utils/logger', () => ({ default: { error: loggerErrorMock } }))

import { deviceDatabasePlugin } from '@/composables/device-database'
import { useDecks } from '@/composables/data'
import { live } from '@/composables/data/live-read'
import { decks } from '@/data/tables'
import { memberState } from '@/stores/member'
import { defineRead, DeviceUnavailableError } from '@/sync'
import { openTestDevice } from '@tests/helpers/device-engine.js'
import { fakeDevice } from '@tests/helpers/fake-device.js'
import { idleSync } from '@tests/helpers/fake-sync.js'

let watched
let unsubscribe
let read
let useThing

function watch(watched_read, { member_id, args }, listener) {
  watched.push({ read: watched_read, member_id, args, listener })
  return unsubscribe
}

function deliver(outcome) {
  watched.at(-1).listener(outcome)
}

function mount(...args) {
  const device = fakeDevice({ status: 'opening', watch })
  const plugin = deviceDatabasePlugin({
    writes: {},
    tables: [],
    sync: idleSync,
    open: () => device
  })
  return withSetup(() => useThing(...args), { plugins: [plugin] })
}

beforeEach(() => {
  memberState.id = 'member-a'
  loggerErrorMock.mockReset()
  watched = []
  unsubscribe = vi.fn()
  read = defineRead({ tables: [decks], run: vi.fn() })
  useThing = live(read)
})

describe('until the first result lands', () => {
  test('reports loading, no data and no error', () => {
    const { result } = mount()

    expect(result.loading.value).toBe(true)
    expect(result.data.value).toBeUndefined()
    expect(result.error.value).toBeNull()
  })

  test('the first result ends loading and shows the data', () => {
    const { result } = mount()

    deliver({ data: ['deck'] })

    expect(result.loading.value).toBe(false)
    expect(result.data.value).toEqual(['deck'])
  })
})

describe('watching', () => {
  test('watches the read with the member id and argument values', () => {
    mount('deck-1', 7)

    expect(watched).toEqual([
      { read, member_id: 'member-a', args: ['deck-1', 7], listener: expect.any(Function) }
    ])
  })

  test.each(['busy', 'newer', 'failed'])(
    'a %s database reports that reason, unlogged and without data',
    (status) => {
      const { result } = mount()

      deliver({ error: new DeviceUnavailableError(status) })

      expect(result.error.value).toEqual({ reason: status })
      expect(result.loading.value).toBe(false)
      expect(result.data.value).toBeUndefined()
      expect(loggerErrorMock).not.toHaveBeenCalled()
    }
  )

  test('a read that fails reports and logs a query error and keeps the data it had', () => {
    const { result } = mount()
    deliver({ data: ['deck'] })
    const before = result.data.value
    const cause = new Error('boom')

    deliver({ error: cause })

    expect(result.error.value).toEqual({ reason: 'query', cause })
    expect(result.data.value).toBe(before)
    expect(loggerErrorMock).toHaveBeenCalledWith('Live read failed', cause)
  })

  test('a result after a failure clears the error and shows the new data', () => {
    const { result } = mount()
    deliver({ error: new Error('boom') })

    deliver({ data: ['fresh'] })

    expect(result.error.value).toBeNull()
    expect(result.data.value).toEqual(['fresh'])
  })
})

describe('member and arguments', () => {
  test('watches for the member signed in when it mounted, even after the member changes', async () => {
    mount('deck-1')

    memberState.id = 'member-b'
    await flushPromises()

    expect(watched).toHaveLength(1)
    expect(watched[0].member_id).toBe('member-a')
  })

  test('no member leaves no data and watches nothing', () => {
    memberState.id = undefined

    const { result } = mount()

    expect(watched).toEqual([])
    expect(result.data.value).toBeUndefined()
    expect(result.loading.value).toBe(false)
  })

  test('unmounting before any result stops the watch', () => {
    const { unmount } = mount()

    unmount()

    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})

describe('against a real device engine', () => {
  test('the deck list updates right after a create', async () => {
    const { db, handle } = await openTestDevice()
    const plugin = deviceDatabasePlugin({
      writes: {},
      tables: [],
      sync: idleSync,
      open: () => handle
    })
    const { result, unmount } = withSetup(() => useDecks(), { plugins: [plugin] })
    await flushPromises()

    expect(result.data.value).toEqual([])

    await handle.writes.createDeck('member-a', { title: 'Fresh' })
    await flushPromises()

    expect(result.data.value.map((deck) => deck.title)).toEqual(['Fresh'])
    unmount()
    await db.close()
  })
})
