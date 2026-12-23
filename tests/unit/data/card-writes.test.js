import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { getTableName } from 'drizzle-orm'

import { createWriteRegistry } from '@/sync/registry'
import { deviceTables } from '@/data/device-tables'
import { deckCards } from '@/data/cards'
import { deviceWrites } from '@/data/device-writes'
import {
  loggedArgs,
  loggedEntry,
  openDeviceEngine,
  placeCard,
  replayEntries,
  seedCard,
  seedDeck
} from '@tests/helpers/device-engine.js'
import { columnValues, firstRow } from '@tests/helpers/query-rows.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { unsentEntries, unsentIds } from '@tests/helpers/unsent-changes.js'
import { seedCardHistory } from '@tests/helpers/study-rows.js'
import { pulledEntry, sentLog } from '@tests/helpers/pulled-entry.js'
import { liveIds, watchProbes, watchTouched } from '@tests/helpers/watch-probes.js'

const sendMock = vi.fn()
const pullMock = vi.fn()

const MEMBER = 'member-a'
const OTHER = 'member-b'
const CREATED = '2026-12-18T10:00:00.000Z'
const EDITED = '2026-12-18T11:00:00.000Z'
const CARD_AND_HISTORY = ['card_mods', 'cards', 'review_logs', 'reviews']
const EACH_ONCE = { card_mods: 1, cards: 1, review_logs: 1, reviews: 1 }

let db
let engine
let device
let writes
let sync

function cardRows() {
  return db.query('select * from cards order by id')
}

function cardRow(id) {
  return firstRow(db, 'select * from cards where id = ?', [id])
}

function deckOrder(deck_id) {
  return columnValues(db, 'select id from cards where deck_id = ? order by rank', [deck_id])
}

function lastArgs(member_id = MEMBER) {
  return loggedArgs(device, member_id)
}

function watchDeviceTables() {
  return watchTouched(engine, deviceTables)
}

function addDeck(member_id = MEMBER) {
  return seedDeck(device, member_id)
}

function createCard(deck_id, place = {}, member_id = MEMBER) {
  return placeCard(engine, member_id, deck_id, place)
}

function addCard(deck_id, place = {}, member_id = MEMBER) {
  return seedCard(device, member_id, deck_id, place)
}

function newCards(deck_id, texts) {
  return texts.map((front_text) => ({ deck_id, front_text, after: null, before: null }))
}

function cardProbes() {
  const tables = deviceTables.filter((table) => CARD_AND_HISTORY.includes(getTableName(table)))
  return watchProbes(engine, tables)
}

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }) => ({ change_id })))
}

function startSync() {
  sync = startFakeSync(engine, { send: sendMock, pull: pullMock })
  return sync
}

beforeEach(async () => {
  device = await openDeviceEngine()
  ;({ db, engine } = device)
  writes = engine.writes
  sync = null
  sendMock.mockReset()
  sendMock.mockImplementation(echo)
  pullMock.mockReset()
  pullMock.mockResolvedValue({ entries: [], has_more: false })
})

afterEach(async () => {
  sync?.stop()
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

  test('two creates fired together at the deck end get distinct ranks in creation order', async () => {
    const deck_id = await addDeck()
    await addCard(deck_id)

    await Promise.all([createCard(deck_id), createCard(deck_id)])
    const [first, second] = (await unsentEntries(db, MEMBER)).slice(-2).map(({ args }) => args)

    expect(first.fields.rank).not.toBe(second.fields.rank)
    expect((await deckOrder(deck_id)).slice(1)).toEqual([first.id, second.id])
  })

  test('a card between two cards sorts between them', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id)
    const last = await addCard(deck_id)

    const middle = await addCard(deck_id, { after: first, before: last })

    expect(await deckOrder(deck_id)).toEqual([first, middle, last])
  })

  test('a card between two cards sorts between them in the live deck cards list', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id)
    const last = await addCard(deck_id)

    const middle = await addCard(deck_id, { after: first, before: last })

    expect(await liveIds(engine, deckCards, MEMBER, [deck_id])).toEqual([first, middle, last])
  })

  test('only a card after sorts first and only a card before sorts last', async () => {
    const deck_id = await addDeck()
    const only = await addCard(deck_id)

    const head = await addCard(deck_id, { before: only })
    const tail = await addCard(deck_id, { after: only })

    expect(await deckOrder(deck_id)).toEqual([head, only, tail])
  })

  test('a neighbour that is missing, in another deck or another member rejects with nothing new', async () => {
    const deck_id = await addDeck()
    const other_deck = await addDeck()
    const their_deck = await addDeck(OTHER)
    const elsewhere = await addCard(other_deck)
    const theirs = await addCard(their_deck, {}, OTHER)
    const before_rows = await cardRows()
    const before_unsent = await unsentIds(db, MEMBER)
    const probes = cardProbes()

    const missing = createCard(deck_id, { after: 'missing' })
    const other = createCard(deck_id, { before: elsewhere })
    const foreign = createCard(deck_id, { after: theirs })

    await expect(missing).rejects.toThrow()
    await expect(other).rejects.toThrow()
    await expect(foreign).rejects.toThrow()
    expect(await cardRows()).toEqual(before_rows)
    expect(await unsentIds(db, MEMBER)).toEqual(before_unsent)
    expect(probes.reruns()).toEqual({})
  })
})

describe('creating a card', () => {
  test('hands back the id of the card it saved', async () => {
    const deck_id = await addDeck()

    const created = await createCard(deck_id)

    expect(await cardRows()).toEqual([expect.objectContaining({ id: created.id, deck_id })])
    expect(created).toEqual({ id: (await lastArgs()).id })
  })

  test('saves the deck, text, worked-out rank and time and logs the rank only', async () => {
    const deck_id = await addDeck()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(CREATED))
    const touched = watchDeviceTables()

    await createCard(deck_id, { front_text: 'hola', back_text: 'hello' })
    const args = await lastArgs()

    const row = await cardRow(args.id)
    expect(row).toMatchObject({
      deck_id,
      member_id: MEMBER,
      front_text: 'hola',
      back_text: 'hello'
    })
    expect(row).toMatchObject({ rank: 'a0', created_at: CREATED })
    expect(touched.names()).toEqual(['cards'])
    expect(args.fields).toMatchObject({ deck_id, rank: 'a0' })
    expect(args.fields).not.toHaveProperty('after')
    expect(args.fields).not.toHaveProperty('before')
  })

  test('an id that already exists is left as it was', async () => {
    const deck_id = await addDeck()
    await createCard(deck_id)
    const args = await lastArgs()
    const again = { ...args, fields: { ...args.fields, front_text: 'Second', rank: 'z0' } }
    const log = sentLog(sendMock)
    pullMock.mockImplementationOnce(async () => ({ entries: log(), has_more: false }))

    await startSync().follow(MEMBER)
    const touched = watchDeviceTables()
    const pulled = pulledEntry({ write_name: 'create_card', args: again })
    pullMock.mockResolvedValueOnce({ entries: log([pulled]), has_more: false })

    await sync.pass()

    expect(touched.names()).toEqual([])
    expect(await cardRow(args.id)).toMatchObject({ front_text: null, rank: 'a0' })
  })

  test('into a deck that is gone saves nothing, is still logged and hands back the logged id', async () => {
    const deck_id = await addDeck()
    await writes.deleteDeck(MEMBER, { id: deck_id })
    const touched = watchDeviceTables()

    const created = await createCard(deck_id)

    expect(touched.names()).toEqual([])
    expect(await cardRows()).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)
    expect(created).toEqual({ id: (await lastArgs()).id })
  })

  test('into another member deck saves nothing and is still logged', async () => {
    const their_deck = await addDeck(OTHER)
    const touched = watchDeviceTables()

    await createCard(their_deck)

    expect(touched.names()).toEqual([])
    expect(await cardRows()).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(1)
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
    const touched = watchDeviceTables()

    await writes.editCard(MEMBER, {
      id: card_id,
      fields: { ...fields, member_id: OTHER }
    })

    const row = await cardRow(card_id)
    expect(row).toMatchObject({ front_text: 'New', back_text: 'Kept', note: 'Hint' })
    expect(row).toMatchObject({ updated_at: EDITED, rank: 'a0', deck_id, member_id: MEMBER })
    expect(touched.names()).toEqual(['cards'])
  })

  test('a missing card or another member card changes nothing but is still logged', async () => {
    const their_deck = await addDeck(OTHER)
    const theirs = await addCard(their_deck, {}, OTHER)
    const before = await cardRows()
    const touched = watchDeviceTables()

    await writes.editCard(MEMBER, { id: 'missing', fields: { front_text: 'Mine' } })
    await writes.editCard(MEMBER, { id: theirs, fields: { front_text: 'Mine' } })

    expect(touched.names()).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(2)
    expect(await cardRows()).toEqual(before)
  })
})

describe('deleting a card', () => {
  test('removes the card with its review, review logs and mods only, once', async () => {
    const deck_id = await addDeck()
    const gone = await addCard(deck_id)
    const kept = await addCard(deck_id)
    await seedCardHistory(db, gone, 'gone')
    await seedCardHistory(db, kept, 'kept')
    const probes = cardProbes()
    const touched = watchDeviceTables()

    await writes.deleteCard(MEMBER, { id: gone })

    expect(touched.names()).toEqual(CARD_AND_HISTORY)
    expect(probes.reruns()).toEqual(EACH_ONCE)
    expect(await db.query('select id from cards')).toEqual([{ id: kept }])
    expect(await db.query('select card_id from reviews')).toEqual([{ card_id: kept }])
    expect(await db.query('select id from review_logs')).toEqual([{ id: 'log-kept' }])
    expect(await db.query('select id from card_mods')).toEqual([{ id: 'mod-kept' }])

    touched.reset()
    await writes.deleteCard(MEMBER, { id: gone })
    expect(touched.names()).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(5)
  })

  test('a pulled delete re-runs reads of the card with its review, review logs and mods', async () => {
    const deck_id = await addDeck()
    const gone = await addCard(deck_id)
    const log = sentLog(sendMock)
    pullMock.mockImplementationOnce(async () => ({ entries: log(), has_more: false }))
    await startSync().follow(MEMBER)
    await seedCardHistory(db, gone, 'gone')
    const probes = cardProbes()
    const removal = pulledEntry({ write_name: 'delete_card', args: { id: gone } })
    pullMock.mockResolvedValueOnce({ entries: log([removal]), has_more: false })

    await sync.pass()

    expect(await cardRow(gone)).toBeUndefined()
    expect(probes.reruns()).toEqual(EACH_ONCE)
  })
})

describe('saving many cards at once', () => {
  test('creates land after the last card in list order and hand back the ids of their rows', async () => {
    const deck_id = await addDeck()
    const last = await addCard(deck_id)
    const inputs = newCards(deck_id, ['One', 'Two', 'Three'])

    const created = await engine.batches.createCard(MEMBER, inputs)

    const ids = created.map(({ id }) => id)
    const rows = await Promise.all(ids.map(cardRow))
    expect(await deckOrder(deck_id)).toEqual([last, ...ids])
    expect(rows.map((row) => row.front_text)).toEqual(['One', 'Two', 'Three'])
  })

  test('moves into another deck land last in list order', async () => {
    const source = await addDeck()
    const target = await addDeck()
    const first = await addCard(source)
    const second = await addCard(source)
    const present = await addCard(target)
    const place = { deck_id: target, after: null, before: null }

    await engine.batches.moveCard(MEMBER, [
      { id: second, ...place },
      { id: first, ...place }
    ])

    expect(await deckOrder(source)).toEqual([])
    expect(await deckOrder(target)).toEqual([present, second, first])
  })

  test('edits apply to every listed card', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id, { front_text: 'Old' })
    const second = await addCard(deck_id, { front_text: 'Old' })
    const kept = await addCard(deck_id, { front_text: 'Old' })

    await engine.batches.editCard(MEMBER, [
      { id: first, fields: { front_text: 'One' } },
      { id: second, fields: { front_text: 'Two' } }
    ])

    expect(await cardRow(first)).toMatchObject({ front_text: 'One' })
    expect(await cardRow(second)).toMatchObject({ front_text: 'Two' })
    expect(await cardRow(kept)).toMatchObject({ front_text: 'Old' })
  })

  test('deletes remove every listed card', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id)
    const kept = await addCard(deck_id)
    const last = await addCard(deck_id)

    await engine.batches.deleteCard(MEMBER, [{ id: first }, { id: last }])

    expect(await deckOrder(deck_id)).toEqual([kept])
  })

  test('a move list whose second item names a missing neighbour changes nothing', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id)
    const second = await addCard(deck_id)
    const before_rows = await cardRows()
    const before_unsent = await unsentIds(db, MEMBER)

    const moves = engine.batches.moveCard(MEMBER, [
      { id: first, deck_id, after: second, before: null },
      { id: second, deck_id, after: 'missing', before: null }
    ])

    await expect(moves).rejects.toThrow('is not among')
    expect(await cardRows()).toEqual(before_rows)
    expect(await unsentIds(db, MEMBER)).toEqual(before_unsent)
  })

  test('replaying the logged entries on an empty cards table gives the same rows', async () => {
    const deck_id = await addDeck()
    const inputs = newCards(deck_id, ['One', 'Two', 'Three'])
    const [first, second, third] = await engine.batches.createCard(MEMBER, inputs)
    await engine.batches.editCard(MEMBER, [{ id: first.id, fields: { front_text: 'Edited' } }])
    await engine.batches.moveCard(MEMBER, [
      { id: first.id, deck_id, after: third.id, before: null }
    ])
    await engine.batches.deleteCard(MEMBER, [{ id: second.id }])
    const entries = await unsentEntries(db, MEMBER)
    const before = await cardRows()
    await db.exec('delete from cards')

    await replayEntries(db, entries)

    expect(before).toHaveLength(2)
    expect(await cardRows()).toEqual(before)
  })
})

describe('replaying the log', () => {
  test('creates, an edit and a delete applied again land the same rows, on this device or an empty one', async () => {
    const deck_id = await addDeck()
    const kept = await addCard(deck_id, { front_text: 'One' })
    const gone = await addCard(deck_id)
    await addCard(deck_id, { after: kept, before: gone })
    await writes.editCard(MEMBER, { id: kept, fields: { front_text: 'Two' } })
    await writes.deleteCard(MEMBER, { id: gone })
    const entries = await unsentEntries(db, MEMBER)
    const before = await cardRows()

    await replayEntries(db, entries)
    const replayed = await cardRows()
    await db.exec('delete from cards')
    await replayEntries(db, entries)
    await replayEntries(db, entries)

    expect(replayed).toEqual(before)
    expect(await cardRows()).toEqual(before)
  })

  test('a create into a deleted deck replays as nothing and a later change still applies', async () => {
    const gone_deck = await addDeck()
    const kept_deck = await addDeck()
    const lost = await addCard(gone_deck)
    const kept = await addCard(kept_deck)
    await writes.editCard(MEMBER, { id: kept, fields: { front_text: 'Edited' } })
    const entries = await unsentEntries(db, MEMBER)
    const card_entries = entries.filter((entry) => entry.write_name.endsWith('_card'))
    await db.exec('delete from decks where id = ?', [gone_deck])
    await db.exec('delete from cards')

    await replayEntries(db, card_entries)

    expect(await cardRow(lost)).toBeUndefined()
    expect(await cardRow(kept)).toMatchObject({ front_text: 'Edited' })
  })
})

describe('registering writes', () => {
  test('one registry from the device writes finds every deck and card write at format 1', () => {
    const registry = createWriteRegistry()
    registry.register(Object.values(deviceWrites))
    const deck_names = ['create_deck', 'edit_deck', 'delete_deck', 'move_deck']
    const card_names = ['create_card', 'edit_card', 'delete_card', 'move_card']
    const all = [...deck_names, ...card_names]

    const found = all.map((name) => registry.find(name, 1).status)

    expect(found).toEqual(all.map(() => 'found'))
  })
})

describe('sending card writes', () => {
  test('a create rides the same queue to the server log', async () => {
    const deck_id = await addDeck()
    await createCard(deck_id)
    const { change_id, args } = await loggedEntry(device, MEMBER)

    await startSync().follow(MEMBER)

    expect(sendMock.mock.calls[0][0]).toContainEqual({
      change_id,
      write_name: 'create_card',
      format: 1,
      args
    })
  })
  test('a batch of creates is sent as separate create_card changes', async () => {
    const deck_id = await addDeck()
    const created = await engine.batches.createCard(MEMBER, newCards(deck_id, ['One', 'Two']))

    await startSync().follow(MEMBER)

    const sent = sendMock.mock.calls[0][0].filter((change) => change.write_name === 'create_card')
    expect(sent.map((change) => change.args.id)).toEqual(created.map(({ id }) => id))
    expect(new Set(sent.map((change) => change.change_id)).size).toBe(2)
  })
})
