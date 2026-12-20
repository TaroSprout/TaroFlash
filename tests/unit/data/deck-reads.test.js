import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ id: 'member-a' })
  return { useMemberStore: () => store, memberState: store }
})

import { deviceDatabasePlugin } from '@/composables/device-database'
import { deviceTables } from '@/data/device-tables'
import { deviceWrites } from '@/data/device-writes'
import { useDeck, useDecks } from '@/composables/data'
import { rankBetween } from '@/data/rank'
import { memberState } from '@/stores/member'
import { openDeviceEngine, seedDeck } from '@tests/helpers/device-engine.js'
import { pulledEntry } from '@tests/helpers/pulled-entry.js'
import { fakeSync } from '@tests/helpers/fake-sync.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'

let db
let engine
let device
let sync
let mounted

const sendMock = vi.fn()
const pullMock = vi.fn()

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }) => ({ change_id })))
}

function pullPage(entries) {
  pullMock.mockResolvedValueOnce({ entries, has_more: false })
  return sync.follow(MEMBER)
}

function mount(composable) {
  const boot = () => Promise.resolve({ status: 'ready', engine })
  const plugin = deviceDatabasePlugin({
    writes: deviceWrites,
    tables: deviceTables,
    sync: () => sync.spec,
    boot
  })
  mounted = withSetup(composable, { plugins: [plugin] })
  return mounted.result
}

function addDeck(fields = {}, member_id = MEMBER) {
  return seedDeck(device, member_id, fields)
}

function editDeck(id, fields) {
  return engine.writes.editDeck(MEMBER, { id, fields })
}

function deleteDeck(id) {
  return engine.writes.deleteDeck(MEMBER, { id })
}

function titles(list) {
  return list.map((deck) => deck.title)
}

beforeEach(async () => {
  memberState.id = MEMBER
  device = await openDeviceEngine()
  ;({ db, engine } = device)
  sendMock.mockReset()
  sendMock.mockImplementation(echo)
  pullMock.mockReset()
  pullMock.mockResolvedValue({ entries: [], has_more: false })
  sync = fakeSync({ send: sendMock, pull: pullMock })
})

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await db.close()
})

describe('useDecks', () => {
  test('lists only the member decks, in deck order', async () => {
    await addDeck({ title: 'First' })
    await addDeck({ title: 'Theirs' }, OTHER)
    await addDeck({ title: 'Second' })

    const { data } = mount(() => useDecks())
    await flushPromises()

    expect(titles(data.value)).toEqual(['First', 'Second'])
  })

  test('follows a create, an edit and a delete without remounting', async () => {
    const kept = await addDeck({ title: 'Kept' })
    const { data } = mount(() => useDecks())
    await flushPromises()

    const added = await addDeck({ title: 'Added' })
    await flushPromises()
    expect(titles(data.value)).toEqual(['Kept', 'Added'])

    await editDeck(kept, { title: 'Renamed' })
    await flushPromises()
    expect(titles(data.value)).toEqual(['Renamed', 'Added'])

    await deleteDeck(added)
    await flushPromises()
    expect(titles(data.value)).toEqual(['Renamed'])
  })

  test('picks up a deck pulled from the server', async () => {
    const { data } = mount(() => useDecks())
    await flushPromises()
    const args = {
      id: '0193b3a0-0000-7000-8000-00000000000a',
      created_at: '2026-12-19T00:00:00.000Z',
      fields: { title: 'Pulled', rank: rankBetween({ prev: null, next: null }) }
    }

    await pullPage([pulledEntry({ write_name: 'create_deck', args })])
    await flushPromises()

    expect(titles(data.value)).toEqual(['Pulled'])
  })

  test('lists decks created in a row in creation order, and a later pulled deck last', async () => {
    for (const title of ['One', 'Two', 'Three', 'Four']) await addDeck({ title })
    const { data } = mount(() => useDecks())
    await flushPromises()
    const top = data.value.at(-1).rank
    const args = {
      id: '0193b3a0-0000-7000-8000-00000000000b',
      created_at: '2026-12-19T00:00:00.000Z',
      fields: { title: 'Pulled', rank: rankBetween({ prev: top, next: null }) }
    }

    await pullPage([pulledEntry({ write_name: 'create_deck', args })])
    await flushPromises()

    expect(titles(data.value)).toEqual(['One', 'Two', 'Three', 'Four', 'Pulled'])
  })

  test('remounting for another member shows only that member decks', async () => {
    await addDeck({ title: 'Mine' })
    await addDeck({ title: 'Theirs' }, OTHER)
    mount(() => useDecks())
    await flushPromises()
    mounted.unmount()

    memberState.id = OTHER
    const { data } = mount(() => useDecks())
    await flushPromises()

    expect(titles(data.value)).toEqual(['Theirs'])
  })
})

describe('useDeck', () => {
  test('gives the deck, and null for a missing id or another member deck', async () => {
    const mine = await addDeck({ title: 'Mine' })
    const theirs = await addDeck({ title: 'Theirs' }, OTHER)

    const found = mount(() => useDeck(mine))
    await flushPromises()
    expect(found.data.value).toMatchObject({ id: mine, title: 'Mine' })
    mounted.unmount()

    const missing = mount(() => useDeck('missing'))
    await flushPromises()
    expect(missing.data.value).toBeNull()
    mounted.unmount()

    const other = mount(() => useDeck(theirs))
    await flushPromises()
    expect(other.data.value).toBeNull()
  })

  test('follows an edit and a delete of the deck without remounting', async () => {
    const id = await addDeck({ title: 'Old' })
    const { data } = mount(() => useDeck(id))
    await flushPromises()

    await editDeck(id, { title: 'New' })
    await flushPromises()
    expect(data.value).toMatchObject({ title: 'New' })

    await deleteDeck(id)
    await flushPromises()
    expect(data.value).toBeNull()
  })
})
