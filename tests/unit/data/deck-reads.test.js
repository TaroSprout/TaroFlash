import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { withSetup } from '@tests/helpers/mount-composable'

vi.mock('@/stores/member', async () => {
  const { reactive } = await import('vue')
  const store = reactive({ id: 'member-a' })
  return { useMemberStore: () => store, memberState: store }
})

import { useDeck, useDecks } from '@/composables/data'
import { rankBetween } from '@/data/rank'
import { memberState } from '@/stores/member'
import { devicePlugin, openTestDevice, seedCard, seedDeck } from '@tests/helpers/device-engine.js'
import { pulledEntry, sentLog } from '@tests/helpers/pulled-entry.js'
import { fakeSync } from '@tests/helpers/fake-sync.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'

let db
let handle
let device
let sync
let mounted

const sendMock = vi.fn()
const pullMock = vi.fn()

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }) => ({ change_id })))
}

function pullPage(entries) {
  const log = sentLog(sendMock)
  pullMock.mockImplementationOnce(async () => ({ entries: log(entries), has_more: false }))
  return sync.follow(MEMBER)
}

function mount(composable) {
  const plugin = devicePlugin(() => handle)
  mounted = withSetup(composable, { plugins: [plugin] })
  return mounted.result
}

function addDeck(fields = {}, member_id = MEMBER) {
  return seedDeck(device, member_id, fields)
}

function editDeck(id, fields) {
  return handle.writes.editDeck(MEMBER, { id, fields })
}

function deleteDeck(id) {
  return handle.writes.deleteDeck(MEMBER, { id })
}

function addCard(deck_id, member_id = MEMBER) {
  return seedCard(device, member_id, deck_id)
}

function addStrayCard(deck_id, member_id) {
  const sql = 'insert into cards (id, deck_id, member_id, created_at, rank) values (?, ?, ?, ?, ?)'
  return db.exec(sql, ['stray', deck_id, member_id, '2026-12-19T00:00:00.000Z', 'a0'])
}

function counts(list) {
  return list.map((deck) => deck.card_count)
}

function titles(list) {
  return list.map((deck) => deck.title)
}

beforeEach(async () => {
  memberState.id = MEMBER
  sendMock.mockReset()
  sendMock.mockImplementation(echo)
  pullMock.mockReset()
  pullMock.mockResolvedValue({ entries: [], has_more: false })
  sync = fakeSync({ send: sendMock, pull: pullMock })
  const opened = await openTestDevice({ sync: sync.spec })
  db = opened.db
  handle = opened.handle
  device = { db, engine: handle }
})

afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  handle.close()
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

describe('deck shape', () => {
  async function readBoth(id) {
    const [list, one] = mount(() => [useDecks(), useDeck(id)])
    await flushPromises()
    return [...list.data.value, one.data.value]
  }

  test('the list and a single deck leave out empty fields and keep falsy ones', async () => {
    const id = await addDeck({ title: 'Bare' })
    const kept = { id, member_id: MEMBER, title: 'Bare', has_image: false, card_count: 0 }
    const empty = ['description', 'tags', 'study_config', 'card_attributes']

    for (const deck of await readBoth(id)) {
      expect(deck).toMatchObject(kept)
      expect(Object.keys(deck).filter((field) => empty.includes(field))).toEqual([])
    }
  })

  test('the list and a single deck give the JSON columns back as objects', async () => {
    const fields = {
      tags: ['verbs'],
      study_config: { shuffle: true },
      cover_config: { palette: 'green', pattern: 'saw' },
      card_attributes: { front: { text_size: 2 }, back: {} }
    }
    const id = await addDeck(fields)

    expect(await readBoth(id)).toMatchObject([fields, fields])
  })
})

describe('card_count', () => {
  test('counts each deck own cards, with 0 for an empty deck and none of another member', async () => {
    const full = await addDeck()
    const empty = await addDeck()
    const theirs = await addDeck({}, OTHER)
    await addCard(full)
    await addCard(full)
    await addCard(theirs, OTHER)
    await addStrayCard(empty, OTHER)

    const { data } = mount(() => useDecks())
    await flushPromises()

    expect(counts(data.value)).toEqual([2, 0])
  })

  test('the list follows a card create, move and delete without remounting', async () => {
    const source = await addDeck()
    const target = await addDeck()
    const { data } = mount(() => useDecks())
    await flushPromises()

    const id = await addCard(source)
    await flushPromises()
    expect(counts(data.value)).toEqual([1, 0])

    await handle.writes.moveCard(MEMBER, { id, deck_id: target, after: null, before: null })
    await flushPromises()
    expect(counts(data.value)).toEqual([0, 1])

    await handle.writes.deleteCard(MEMBER, { id })
    await flushPromises()
    expect(counts(data.value)).toEqual([0, 0])
  })

  test('a single deck follows a card created here and one pulled from the server', async () => {
    const deck_id = await addDeck()
    const { data } = mount(() => useDeck(deck_id))
    await flushPromises()
    expect(data.value.card_count).toBe(0)

    await addCard(deck_id)
    await flushPromises()
    expect(data.value.card_count).toBe(1)

    const args = {
      id: '0193b3a0-0000-7000-8000-0000000000a1',
      created_at: '2026-12-19T00:00:00.000Z',
      fields: { deck_id, rank: 'a5' }
    }
    await pullPage([pulledEntry({ write_name: 'create_card', args })])
    await flushPromises()
    expect(data.value.card_count).toBe(2)
  })
})
