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
import { decks } from '@/data/decks'
import { memberState } from '@/stores/member'
import { defineRead } from '@/sync'
import { openDeviceEngine } from '@tests/helpers/device-engine.js'
import { fakeEngine } from '@tests/helpers/fake-engine.js'
import { idleSync } from '@tests/helpers/fake-sync.js'

let watched
let unsubscribe
let read
let useThing

function deferred() {
  let resolve
  const promise = new Promise((done) => (resolve = done))
  return { promise, resolve }
}

function watch(watched_read, { member_id, args }, listener) {
  watched.push({ read: watched_read, member_id, args, listener })
  return unsubscribe
}

function deliver(outcome) {
  watched.at(-1).listener(outcome)
}

function ready() {
  return { status: 'ready', engine: fakeEngine({ reads: { watch } }) }
}

function mount(boot, ...args) {
  const plugin = deviceDatabasePlugin({ writes: {}, tables: [], sync: idleSync, boot })
  return withSetup(() => useThing(...args), { plugins: [plugin] })
}

async function mountReady(...args) {
  const mounted = mount(() => Promise.resolve(ready()), ...args)
  await flushPromises()
  return mounted
}

beforeEach(() => {
  memberState.id = 'member-a'
  loggerErrorMock.mockReset()
  watched = []
  unsubscribe = vi.fn()
  read = defineRead({ tables: [decks], run: vi.fn() })
  useThing = live(read)
})

describe('while the database opens', () => {
  test('reports loading, no data and no error', () => {
    const { result } = mount(() => new Promise(() => {}))

    expect(result.loading.value).toBe(true)
    expect(result.data.value).toBeUndefined()
    expect(result.error.value).toBeNull()
    expect(watched).toEqual([])
  })

  test('stays loading once ready until the first result lands', async () => {
    const { result } = await mountReady()
    expect(result.loading.value).toBe(true)

    deliver({ data: ['deck'] })

    expect(result.loading.value).toBe(false)
    expect(result.data.value).toEqual(['deck'])
  })
})

describe('once ready', () => {
  test('watches the read with the member id and argument values', async () => {
    await mountReady('deck-1', 7)

    expect(watched).toEqual([
      { read, member_id: 'member-a', args: ['deck-1', 7], listener: expect.any(Function) }
    ])
  })

  test.each(['busy', 'newer', 'failed'])(
    'a %s boot reports that reason without watching the read',
    async (status) => {
      const { result } = mount(() => Promise.resolve({ status, error: new Error(status) }))
      await flushPromises()

      expect(result.error.value).toEqual({ reason: status })
      expect(result.loading.value).toBe(false)
      expect(result.data.value).toBeUndefined()
      expect(watched).toEqual([])
    }
  )

  test('a read that fails reports and logs a query error and keeps the data it had', async () => {
    const { result } = await mountReady()
    deliver({ data: ['deck'] })
    const before = result.data.value
    const cause = new Error('boom')

    deliver({ error: cause })

    expect(result.error.value).toEqual({ reason: 'query', cause })
    expect(result.data.value).toBe(before)
    expect(loggerErrorMock).toHaveBeenCalledWith('Live read failed', cause)
  })

  test('a result after a failure clears the error and shows the new data', async () => {
    const { result } = await mountReady()
    deliver({ error: new Error('boom') })

    deliver({ data: ['fresh'] })

    expect(result.error.value).toBeNull()
    expect(result.data.value).toEqual(['fresh'])
  })
})

describe('member and arguments', () => {
  test('watches for the member signed in when it mounted, even after the member changes', async () => {
    await mountReady('deck-1')

    memberState.id = 'member-b'
    await flushPromises()

    expect(watched).toHaveLength(1)
    expect(watched[0].member_id).toBe('member-a')
  })

  test('no member leaves no data and watches nothing', async () => {
    memberState.id = undefined

    const { result } = await mountReady()

    expect(watched).toEqual([])
    expect(result.data.value).toBeUndefined()
    expect(result.loading.value).toBe(false)
  })

  test('unmounting before the database opens never watches the read', async () => {
    const opening = deferred()
    const { unmount } = mount(() => opening.promise)

    unmount()
    opening.resolve(ready())
    await flushPromises()

    expect(watched).toEqual([])
  })

  test('unmounting stops the watch', async () => {
    const { unmount } = await mountReady()

    unmount()

    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})

describe('against a real device engine', () => {
  test('the deck list updates right after a create', async () => {
    const { db, engine } = await openDeviceEngine()
    const plugin = deviceDatabasePlugin({
      writes: {},
      tables: [],
      sync: idleSync,
      boot: () => Promise.resolve({ status: 'ready', engine })
    })
    const { result, unmount } = withSetup(() => useDecks(), { plugins: [plugin] })
    await flushPromises()

    expect(result.data.value).toEqual([])

    await engine.writes.createDeck('member-a', { title: 'Fresh' })
    await flushPromises()

    expect(result.data.value.map((deck) => deck.title)).toEqual(['Fresh'])
    unmount()
    await db.close()
  })
})
