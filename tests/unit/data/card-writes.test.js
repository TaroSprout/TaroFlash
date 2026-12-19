import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { sendChangesMock } = vi.hoisted(() => ({ sendChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ sendChanges: sendChangesMock }))

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createChanges, createWriteRegistry, sendBatch } from '@/sync'
import { deviceWrites } from '@/data'
import { cardWrites, newCardChange } from '@/data/cards'
import { deckWrites } from '@/data/decks'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const CREATED = '2026-12-18T10:00:00.000Z'
const EDITED = '2026-12-18T11:00:00.000Z'
const { create, edit, delete: remove, editChange, deleteChange } = cardWrites

let db
let changes

function cardRows() {
  return db.query('select * from cards order by id')
}

async function cardRow(id) {
  const [row] = await db.query('select * from cards where id = ?', [id])
  return row
}

async function deckOrder(deck_id) {
  const rows = await db.query('select id from cards where deck_id = ? order by rank', [deck_id])
  return rows.map((row) => row.id)
}

async function addDeck(member_id = MEMBER) {
  const made = await deckWrites.createChange(db, member_id, {})
  await changes.run(deckWrites.create, made)
  return made.args.id
}

async function addCard(deck_id, place = {}, member_id = MEMBER) {
  const card = { deck_id, after: null, before: null, ...place }
  const made = await newCardChange(db, member_id, card)
  await changes.run(create, made)
  return made.args.id
}

async function seedReview(card_id, tag) {
  await db.exec('insert into reviews (card_id, member_id, created_at) values (?, ?, ?)', [
    card_id,
    MEMBER,
    CREATED
  ])
  await db.exec(
    'insert into review_logs (id, card_id, member_id, created_at, rating, state, due, review) values (?, ?, ?, ?, ?, ?, ?, ?)',
    [`log-${tag}`, card_id, MEMBER, CREATED, 3, 2, EDITED, CREATED]
  )
}

function deviceRegistry() {
  const registry = createWriteRegistry()
  registry.register(deviceWrites)
  return registry
}

async function replay(entries) {
  const registry = deviceRegistry()

  for (const entry of entries) {
    const { write } = registry.find(entry.write_name, entry.format)
    await db.transaction((tx) => write.apply(tx, entry.args, entry.member_id))
  }
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  changes = createChanges(db, deviceWrites)
})

afterEach(async () => {
  vi.useRealTimers()
  await db.close()
})

describe('placing a new card', () => {
  test('the first card fills an empty deck and a card with no neighbours lands after the last', async () => {
    const deck_id = await addDeck()

    const first = await addCard(deck_id)
    const second = await addCard(deck_id)

    expect(await deckOrder(deck_id)).toEqual([first, second])
  })

  test('a card between two cards sorts between them', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id)
    const last = await addCard(deck_id)

    const middle = await addCard(deck_id, { after: first, before: last })

    expect(await deckOrder(deck_id)).toEqual([first, middle, last])
  })

  test('only a card after sorts first and only a card before sorts last', async () => {
    const deck_id = await addDeck()
    const only = await addCard(deck_id)

    const head = await addCard(deck_id, { before: only })
    const tail = await addCard(deck_id, { after: only })

    expect(await deckOrder(deck_id)).toEqual([head, only, tail])
  })

  test('a neighbour that is missing, in another deck or another member throws before saving', async () => {
    const deck_id = await addDeck()
    const other_deck = await addDeck()
    const their_deck = await addDeck(OTHER)
    const elsewhere = await addCard(other_deck)
    const theirs = await addCard(their_deck, {}, OTHER)
    const before_rows = await cardRows()
    const before_unsent = await unsentIds(changes, MEMBER)

    const missing = newCardChange(db, MEMBER, { deck_id, after: 'missing', before: null })
    const other = newCardChange(db, MEMBER, { deck_id, after: null, before: elsewhere })
    const foreign = newCardChange(db, MEMBER, { deck_id, after: theirs, before: null })

    await expect(missing).rejects.toThrow()
    await expect(other).rejects.toThrow()
    await expect(foreign).rejects.toThrow()
    expect(await cardRows()).toEqual(before_rows)
    expect(await unsentIds(changes, MEMBER)).toEqual(before_unsent)
  })
})

describe('creating a card', () => {
  test('saves the deck, text, worked-out rank and time and logs the rank only', async () => {
    const deck_id = await addDeck()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(CREATED))
    const card = { deck_id, after: null, before: null, front_text: 'hola', back_text: 'hello' }

    const made = await newCardChange(db, MEMBER, card)
    const result = await changes.run(create, made)

    const row = await cardRow(made.args.id)
    expect(row).toMatchObject({
      deck_id,
      member_id: MEMBER,
      front_text: 'hola',
      back_text: 'hello'
    })
    expect(row).toMatchObject({ rank: 'a0', created_at: CREATED })
    expect(result.tables).toEqual(['cards'])
    expect(made.args.fields).toMatchObject({ deck_id, rank: 'a0' })
    expect(made.args.fields).not.toHaveProperty('after')
    expect(made.args.fields).not.toHaveProperty('before')
    expect(await unsentIds(changes, MEMBER)).toContain(made.change_id)
  })

  test('an id that already exists is left as it was', async () => {
    const deck_id = await addDeck()
    const made = await newCardChange(db, MEMBER, { deck_id, after: null, before: null })
    await changes.run(create, made)
    const fields = { ...made.args.fields, front_text: 'Second', rank: 'z0' }
    const again = { ...made, change_id: 'again', args: { ...made.args, fields } }

    const result = await changes.run(create, again)

    expect(result.tables).toEqual([])
    expect(await cardRow(made.args.id)).toMatchObject({ front_text: null, rank: 'a0' })
  })

  test('into a deck deleted after the change was built saves nothing and is still logged', async () => {
    const deck_id = await addDeck()
    const made = await newCardChange(db, MEMBER, { deck_id, after: null, before: null })
    await changes.run(deckWrites.delete, deckWrites.deleteChange(MEMBER, deck_id))

    const result = await changes.run(create, made)

    expect(result).toMatchObject({ tables: [], logged: true })
    expect(await cardRows()).toEqual([])
  })

  test('into another member deck saves nothing and is still logged', async () => {
    const their_deck = await addDeck(OTHER)
    const made = await newCardChange(db, MEMBER, { deck_id: their_deck, after: null, before: null })

    const result = await changes.run(create, made)

    expect(result).toMatchObject({ tables: [], logged: true })
    expect(await cardRows()).toEqual([])
  })
})

describe('editing a card', () => {
  test('changes only the named card text and stamps the edit time', async () => {
    const deck_id = await addDeck()
    const other_deck = await addDeck()
    const card_id = await addCard(deck_id, { front_text: 'Old', back_text: 'Kept' })
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(EDITED))
    const fields = { front_text: 'New', note: 'Hint', rank: 'z0', deck_id: other_deck }

    const change = editChange(MEMBER, card_id, { ...fields, member_id: OTHER })
    const result = await changes.run(edit, change)

    const row = await cardRow(card_id)
    expect(row).toMatchObject({ front_text: 'New', back_text: 'Kept', note: 'Hint' })
    expect(row).toMatchObject({ updated_at: EDITED, rank: 'a0', deck_id, member_id: MEMBER })
    expect(result.tables).toEqual(['cards'])
  })

  test('a missing card or another member card changes nothing but is still logged', async () => {
    const their_deck = await addDeck(OTHER)
    const theirs = await addCard(their_deck, {}, OTHER)
    const before = await cardRows()

    const missing = await changes.run(edit, editChange(MEMBER, 'missing', { front_text: 'Mine' }))
    const other = await changes.run(edit, editChange(MEMBER, theirs, { front_text: 'Mine' }))

    expect(missing).toMatchObject({ tables: [], logged: true })
    expect(other).toMatchObject({ tables: [], logged: true })
    expect(await cardRows()).toEqual(before)
  })
})

describe('deleting a card', () => {
  test('removes the card with its review and review logs only, once', async () => {
    const deck_id = await addDeck()
    const gone = await addCard(deck_id)
    const kept = await addCard(deck_id)
    await seedReview(gone, 'gone')
    await seedReview(kept, 'kept')

    const result = await changes.run(remove, deleteChange(MEMBER, gone))

    expect(result.tables).toEqual(['cards', 'reviews', 'review_logs'])
    expect(await db.query('select id from cards')).toEqual([{ id: kept }])
    expect(await db.query('select card_id from reviews')).toEqual([{ card_id: kept }])
    expect(await db.query('select id from review_logs')).toEqual([{ id: 'log-kept' }])

    const again = await changes.run(remove, deleteChange(MEMBER, gone))
    expect(again).toMatchObject({ tables: [], logged: true })
  })
})

describe('replaying the log', () => {
  test('creates, an edit and a delete applied again land the same rows, on this device or an empty one', async () => {
    const deck_id = await addDeck()
    const kept = await addCard(deck_id, { front_text: 'One' })
    const gone = await addCard(deck_id)
    await addCard(deck_id, { after: kept, before: gone })
    await changes.run(edit, editChange(MEMBER, kept, { front_text: 'Two' }))
    await changes.run(remove, deleteChange(MEMBER, gone))
    const entries = await changes.readUnsent(MEMBER)
    const before = await cardRows()

    await replay(entries)
    const replayed = await cardRows()
    await db.exec('delete from cards')
    await replay(entries)
    await replay(entries)

    expect(replayed).toEqual(before)
    expect(await cardRows()).toEqual(before)
  })

  test('a create into a deleted deck replays as nothing and a later change still applies', async () => {
    const gone_deck = await addDeck()
    const kept_deck = await addDeck()
    const lost = await addCard(gone_deck)
    const kept = await addCard(kept_deck)
    await changes.run(edit, editChange(MEMBER, kept, { front_text: 'Edited' }))
    const entries = await changes.readUnsent(MEMBER)
    const card_entries = entries.filter((entry) => entry.write_name.endsWith('_card'))
    await db.exec('delete from decks where id = ?', [gone_deck])
    await db.exec('delete from cards')

    await replay(card_entries)

    expect(await cardRow(lost)).toBeUndefined()
    expect(await cardRow(kept)).toMatchObject({ front_text: 'Edited' })
  })
})

describe('registering writes', () => {
  test('one registry from the device writes finds every deck and card write at format 1', () => {
    const registry = deviceRegistry()
    const names = ['create_deck', 'edit_deck', 'delete_deck']
    const all = [...names, 'create_card', 'edit_card', 'delete_card']

    const found = all.map((name) => registry.find(name, 1).status)

    expect(found).toEqual(all.map(() => 'found'))
  })
})

describe('sending card writes', () => {
  test('a create rides the same queue to the server log', async () => {
    const deck_id = await addDeck()
    const made = await newCardChange(db, MEMBER, { deck_id, after: null, before: null })
    await changes.run(create, made)
    sendChangesMock.mockResolvedValue([{ change_id: made.change_id, seq: 2 }])

    await sendBatch(changes, MEMBER, () => true)

    expect(sendChangesMock.mock.calls[0][0]).toContainEqual({
      change_id: made.change_id,
      write_name: 'create_card',
      format: 1,
      args: made.args
    })
  })
})
