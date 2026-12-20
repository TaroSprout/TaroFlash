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
import { cards } from '@/data/cards'
import { decks } from '@/data/decks'
import { reviews } from '@/data/reviews'
import { defineRead } from '@/data/read'
import { memberState } from '@/stores/member'
import { createTouchedHub } from '@/sync/touched'
import { openDeviceEngine } from '@tests/helpers/device-engine.js'
import { idleSync } from '@tests/helpers/fake-sync.js'

const DB = { name: 'device' }

let hub
let run
let useThing

function deferred() {
  let resolve
  const promise = new Promise((done) => (resolve = done))
  return { promise, resolve }
}

function ready() {
  return {
    status: 'ready',
    engine: { reads: { reader: DB, onTouched: hub.on }, startSync: vi.fn(() => vi.fn()) }
  }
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
  hub = createTouchedHub()
  run = vi.fn(async (db, member_id, ...args) => ({ member_id, args }))
  useThing = live(defineRead({ tables: [decks], run }))
})

describe('while the database opens', () => {
  test('reports loading, no data and no error', () => {
    const { result } = mount(() => new Promise(() => {}))

    expect(result.loading.value).toBe(true)
    expect(result.data.value).toBeUndefined()
    expect(result.error.value).toBeNull()
    expect(run).not.toHaveBeenCalled()
  })

  test('stays loading once ready until the first result lands', async () => {
    const first = deferred()
    run.mockReturnValueOnce(first.promise)

    const { result } = await mountReady()
    expect(result.loading.value).toBe(true)

    first.resolve(['deck'])
    await flushPromises()

    expect(result.loading.value).toBe(false)
    expect(result.data.value).toEqual(['deck'])
  })
})

describe('once ready', () => {
  test('runs the read with the read port reader, member id and argument values', async () => {
    const { result } = await mountReady('deck-1', 7)

    expect(run).toHaveBeenCalledWith(DB, 'member-a', 'deck-1', 7)
    expect(result.data.value).toEqual({ member_id: 'member-a', args: ['deck-1', 7] })
    expect(result.loading.value).toBe(false)
    expect(result.error.value).toBeNull()
  })

  test.each(['busy', 'newer', 'failed'])(
    'a %s boot reports that reason without running the read',
    async (status) => {
      const { result } = mount(() => Promise.resolve({ status, error: new Error(status) }))
      await flushPromises()

      expect(result.error.value).toEqual({ reason: status })
      expect(result.loading.value).toBe(false)
      expect(result.data.value).toBeUndefined()
      expect(run).not.toHaveBeenCalled()
    }
  )

  test('a read that throws reports a query error and keeps the data it had', async () => {
    const { result } = await mountReady()
    const before = result.data.value
    const cause = new Error('boom')
    run.mockRejectedValueOnce(cause)

    hub.announce([decks])
    await flushPromises()

    expect(result.error.value).toEqual({ reason: 'query', cause })
    expect(result.data.value).toBe(before)
    expect(loggerErrorMock).toHaveBeenCalledWith(expect.any(String), cause)
  })
})

describe('touched tables', () => {
  test('a touch naming one of its tables re-runs and keeps the old data while it does', async () => {
    const { result } = await mountReady()
    const before = result.data.value
    const next = deferred()
    run.mockReturnValueOnce(next.promise)

    hub.announce([cards, decks])

    expect(run).toHaveBeenCalledTimes(2)
    expect(result.loading.value).toBe(false)
    expect(result.data.value).toBe(before)

    next.resolve(['fresh'])
    await flushPromises()
    expect(result.data.value).toEqual(['fresh'])
  })

  test('a touch naming none of its tables does not re-run', async () => {
    await mountReady()

    hub.announce([cards, reviews])
    await flushPromises()

    expect(run).toHaveBeenCalledTimes(1)
  })

  test('a touch after unmount does not run the read', async () => {
    const { unmount } = await mountReady()

    unmount()
    hub.announce([decks])
    await flushPromises()

    expect(run).toHaveBeenCalledTimes(1)
  })
})

describe('member and arguments', () => {
  test('reads with the member signed in when it mounted, even after the member changes', async () => {
    const { result } = await mountReady('deck-1')

    memberState.id = 'member-b'
    hub.announce([decks])
    await flushPromises()

    expect(run).toHaveBeenLastCalledWith(DB, 'member-a', 'deck-1')
    expect(result.data.value).toEqual({ member_id: 'member-a', args: ['deck-1'] })
  })

  test('no member leaves no data and runs nothing', async () => {
    memberState.id = undefined

    const { result } = await mountReady()

    expect(run).not.toHaveBeenCalled()
    expect(result.data.value).toBeUndefined()
    expect(result.loading.value).toBe(false)
  })

  test('unmounting before the database opens never runs the read', async () => {
    const opening = deferred()
    const { unmount } = mount(() => opening.promise)

    unmount()
    opening.resolve(ready())
    await flushPromises()

    expect(run).not.toHaveBeenCalled()
  })
})

describe('overlapping runs', () => {
  test('the newest run wins when an older one resolves later', async () => {
    const older = deferred()
    const newer = deferred()
    const { result } = await mountReady()
    run.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)

    hub.announce([decks])
    hub.announce([decks])
    newer.resolve(['newer'])
    await flushPromises()
    older.resolve(['older'])
    await flushPromises()

    expect(result.data.value).toEqual(['newer'])
  })
})

describe('against a real device engine', () => {
  test('the reader refuses writes and the deck list updates right after a create', async () => {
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
    await expect(engine.reads.reader.exec('delete from decks')).rejects.toThrow()

    await engine.writes.createDeck('member-a', { title: 'Fresh' })
    await flushPromises()

    expect(result.data.value.map((deck) => deck.title)).toEqual(['Fresh'])
    unmount()
    await db.close()
  })
})
