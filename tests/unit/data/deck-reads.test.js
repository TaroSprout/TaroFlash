import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

const { pullChangesMock } = vi.hoisted(() => ({ pullChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ pullChanges: pullChangesMock, sendChanges: vi.fn() }))
vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ id: 'member-a' })
  return { useMemberStore: () => store, memberState: store }
})

import { upgradeDatabase } from '@/platform/database/upgrade'
import { deviceDatabasePlugin } from '@/composables/device-database'
import { changeUpgrades, createChanges, createWriteRegistry, newChangeId } from '@/sync'
import { deviceWrites } from '@/data'
import { deckWrites, useDeck, useDecks } from '@/data/decks'
import { memberState } from '@/stores/member'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const { create, edit, delete: remove, createChange, editChange, deleteChange } = deckWrites

let db
let changes
let mounted

function mount(composable) {
  const boot = () => Promise.resolve({ status: 'ready', db, changes })
  const plugin = deviceDatabasePlugin({ boot })
  mounted = withSetup(composable, { plugins: [plugin] })
  return mounted.result
}

async function addDeck(fields = {}, member_id = MEMBER) {
  const made = await createChange(db, member_id, fields)
  await changes.run(create, made)
  return made.args.id
}

function titles(list) {
  return list.map((deck) => deck.title)
}

function pulledEntry(made) {
  return {
    seq: 1,
    change_id: newChangeId(),
    write_name: 'create_deck',
    format: 1,
    args: made.args,
    recorded_at: '2026-12-19T00:00:00Z'
  }
}

beforeEach(async () => {
  memberState.id = MEMBER
  pullChangesMock.mockReset()
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  changes = createChanges(db)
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

    await changes.run(edit, editChange(MEMBER, kept, { title: 'Renamed' }))
    await flushPromises()
    expect(titles(data.value)).toEqual(['Renamed', 'Added'])

    await changes.run(remove, deleteChange(MEMBER, added))
    await flushPromises()
    expect(titles(data.value)).toEqual(['Renamed'])
  })

  test('picks up a deck pulled from the server', async () => {
    const { data } = mount(() => useDecks())
    await flushPromises()
    const made = await createChange(db, MEMBER, { title: 'Pulled' })
    pullChangesMock.mockResolvedValueOnce({ entries: [pulledEntry(made)], has_more: false })
    const registry = createWriteRegistry()
    registry.register(deviceWrites)

    await changes.pull(MEMBER, registry, () => true)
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

    await changes.run(edit, editChange(MEMBER, id, { title: 'New' }))
    await flushPromises()
    expect(data.value).toMatchObject({ title: 'New' })

    await changes.run(remove, deleteChange(MEMBER, id))
    await flushPromises()
    expect(data.value).toBeNull()
  })
})
