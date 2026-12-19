import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ id: 'member-a' })
  return { useMemberStore: () => store, memberState: store }
})

import { deviceDatabasePlugin } from '@/composables/device-database'
import { deviceWrites } from '@/data/device-writes'
import { useDeck, useDecks } from '@/data/decks'
import { memberState } from '@/stores/member'
import { loggedEntry, openDeviceEngine } from '@tests/helpers/device-engine.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'

let db
let engine
let mounted

function mount(composable) {
  const boot = () => Promise.resolve({ status: 'ready', engine })
  const plugin = deviceDatabasePlugin({ writes: deviceWrites, boot })
  mounted = withSetup(composable, { plugins: [plugin] })
  return mounted.result
}

async function addDeck(fields = {}, member_id = MEMBER) {
  const result = await engine.writes.createDeck(member_id, fields)
  const entry = await loggedEntry(engine, member_id, result.change_id)
  return entry.args.id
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

function pulledEntry(args) {
  return {
    seq: 1,
    change_id: crypto.randomUUID(),
    write_name: 'create_deck',
    format: 1,
    args,
    recorded_at: '2026-12-19T00:00:00Z'
  }
}

beforeEach(async () => {
  memberState.id = MEMBER
  ;({ db, engine } = await openDeviceEngine())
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
      fields: { title: 'Pulled', rank: 1000 }
    }

    await engine.sync.applyPulledPage(MEMBER, [pulledEntry(args)])
    await flushPromises()

    expect(titles(data.value)).toEqual(['Pulled'])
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
