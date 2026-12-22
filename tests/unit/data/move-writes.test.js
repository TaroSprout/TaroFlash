import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { deckCards } from '@/data/cards'
import { deckList } from '@/data/decks'
import { deviceTables } from '@/data/device-tables'
import { loggedEntry, openDeviceEngine, seedCard, seedDeck } from '@tests/helpers/device-engine.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { pulledEntry, sentLog } from '@tests/helpers/pulled-entry.js'
import { firstRow } from '@tests/helpers/query-rows.js'
import { seedCardHistory } from '@tests/helpers/study-rows.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'
import { liveIds, watchTouched } from '@tests/helpers/watch-probes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const MOVED = '2026-12-18T11:00:00.000Z'
const LAST = { after: null, before: null }

let db
let device
let engine
let writes
let sync

function addDeck(member_id = MEMBER) {
  return seedDeck(device, member_id)
}

function addCard(deck_id, fields = {}, member_id = MEMBER) {
  return seedCard(device, member_id, deck_id, fields)
}

function cardRow(id) {
  return firstRow(db, 'select * from cards where id = ?', [id])
}

function deckOrder(deck_id) {
  return liveIds(engine, deckCards, MEMBER, [deck_id])
}

function listOrder() {
  return liveIds(engine, deckList, MEMBER)
}

function history() {
  const tables = ['reviews', 'review_logs', 'card_mods']
  return Promise.all(tables.map((table) => db.query(`select * from ${table} order by rowid`)))
}

async function snapshot() {
  return {
    decks: await db.query('select * from decks order by id'),
    cards: await db.query('select * from cards order by id')
  }
}

async function expectNothingSavedOrLogged(move) {
  const rows = await snapshot()
  const unsent = await unsentIds(db, MEMBER)

  await expect(move()).rejects.toThrow('is not among')

  expect(await snapshot()).toEqual(rows)
  expect(await unsentIds(db, MEMBER)).toEqual(unsent)
}

async function expectOnlyLogged(write_name, move) {
  const rows = await snapshot()
  const unsent = await unsentIds(db, MEMBER)
  const touched = watchTouched(engine, deviceTables)

  await move()

  expect(touched.names()).toEqual([])
  expect(await snapshot()).toEqual(rows)
  expect(await unsentIds(db, MEMBER)).toHaveLength(unsent.length + 1)
  expect(await loggedEntry(device, MEMBER)).toMatchObject({ write_name, format: 1 })
}

beforeEach(async () => {
  device = await openDeviceEngine()
  ;({ db, engine } = device)
  writes = engine.writes
  sync = null
})

afterEach(async () => {
  sync?.stop()
  vi.useRealTimers()
  await db.close()
})

describe('moving a card', () => {
  test('between two cards in its deck puts it there in the live deck cards list', async () => {
    const deck_id = await addDeck()
    const first = await addCard(deck_id)
    const second = await addCard(deck_id)
    const third = await addCard(deck_id)

    await writes.moveCard(MEMBER, { id: third, deck_id, after: first, before: second })

    expect(await deckOrder(deck_id)).toEqual([first, third, second])
  })

  test('to another deck puts it between the named cards and logs no neighbours', async () => {
    const source = await addDeck()
    const target = await addDeck()
    const id = await addCard(source)
    const first = await addCard(target)
    const last = await addCard(target)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(MOVED))

    await writes.moveCard(MEMBER, { id, deck_id: target, after: first, before: last })
    const { args } = await loggedEntry(device, MEMBER)
    const { rank } = await cardRow(id)
    vi.useRealTimers()

    expect(args).toEqual({ id, deck_id: target, rank, updated_at: MOVED })
    expect(await cardRow(id)).toMatchObject({ deck_id: target, updated_at: MOVED })
    expect(await deckOrder(source)).toEqual([])
    expect(await deckOrder(target)).toEqual([first, id, last])
  })

  test('to another deck with no neighbours lands last and keeps its text and history', async () => {
    const source = await addDeck()
    const target = await addDeck()
    const text = { front_text: 'hola', back_text: 'hello', note: 'Hint' }
    const id = await addCard(source, text)
    const present = await addCard(target)
    await seedCardHistory(db, id, 'moved')
    const before = await history()

    await writes.moveCard(MEMBER, { id, deck_id: target, ...LAST })

    expect(await deckOrder(target)).toEqual([present, id])
    expect(await cardRow(id)).toMatchObject(text)
    expect(before.map((rows) => rows.length)).toEqual([1, 1, 1])
    expect(await history()).toEqual(before)
  })

  test('naming a neighbour that is missing, in another deck or another member fails', async () => {
    const deck_id = await addDeck()
    const other_deck = await addDeck()
    const their_deck = await addDeck(OTHER)
    const id = await addCard(deck_id)
    const elsewhere = await addCard(other_deck)
    const theirs = await addCard(their_deck, {}, OTHER)

    for (const after of ['missing', elsewhere, theirs]) {
      await expectNothingSavedOrLogged(() =>
        writes.moveCard(MEMBER, { id, deck_id, after, before: null })
      )
    }
  })

  test('naming a neighbour fails when the target deck is gone too', async () => {
    const deck_id = await addDeck()
    const gone_deck = await addDeck()
    const id = await addCard(deck_id)
    const neighbour = await addCard(gone_deck)
    await writes.deleteDeck(MEMBER, { id: gone_deck })

    await expectNothingSavedOrLogged(() =>
      writes.moveCard(MEMBER, { id, deck_id: gone_deck, after: neighbour, before: null })
    )
  })

  test('that is gone or another member changes nothing and is still logged', async () => {
    const deck_id = await addDeck()
    const their_deck = await addDeck(OTHER)
    const theirs = await addCard(their_deck, {}, OTHER)

    for (const id of ['missing', theirs]) {
      await expectOnlyLogged('move_card', () => writes.moveCard(MEMBER, { id, deck_id, ...LAST }))
    }
  })

  test('into a deck that is gone or another member changes nothing and is still logged', async () => {
    const deck_id = await addDeck()
    const their_deck = await addDeck(OTHER)
    const id = await addCard(deck_id)

    for (const target of ['missing', their_deck]) {
      await expectOnlyLogged('move_card', () =>
        writes.moveCard(MEMBER, { id, deck_id: target, ...LAST })
      )
    }
  })
})

describe('moving a deck', () => {
  test('between two decks puts it there in the live deck list and logs no neighbours', async () => {
    const first = await addDeck()
    const second = await addDeck()
    const third = await addDeck()

    await writes.moveDeck(MEMBER, { id: third, after: first, before: second })

    expect(await listOrder()).toEqual([first, third, second])
    const { args } = await loggedEntry(device, MEMBER)
    expect(Object.keys(args).sort()).toEqual(['id', 'rank', 'updated_at'])
  })

  test('naming a neighbour that is missing or another member fails', async () => {
    const id = await addDeck()
    const theirs = await addDeck(OTHER)

    for (const after of ['missing', theirs]) {
      await expectNothingSavedOrLogged(() => writes.moveDeck(MEMBER, { id, after, before: null }))
    }
  })

  test('that is gone or another member changes nothing and is still logged', async () => {
    const theirs = await addDeck(OTHER)

    for (const id of ['missing', theirs]) {
      await expectOnlyLogged('move_deck', () => writes.moveDeck(MEMBER, { id, ...LAST }))
    }
  })
})

describe('pulling a move', () => {
  test('into a deleted deck changes nothing and the changes after it still land', async () => {
    const deck_id = await addDeck()
    const gone_deck = await addDeck()
    const id = await addCard(deck_id)
    await writes.deleteDeck(MEMBER, { id: gone_deck })
    const send = vi.fn(async (batch) => batch.map(({ change_id }) => ({ change_id })))
    const pull = vi.fn(async () => ({ entries: [], has_more: false }))
    const log = sentLog(send)
    pull.mockImplementationOnce(async () => ({ entries: log(), has_more: false }))
    sync = startFakeSync(engine, { send, pull })
    await sync.follow(MEMBER)
    const before = await cardRow(id)
    const move_args = { id, deck_id: gone_deck, rank: 'a5', updated_at: MOVED }
    const edit_args = { id: deck_id, updated_at: MOVED, fields: { title: 'After' } }
    const move = pulledEntry({ write_name: 'move_card', args: move_args })
    const edit = pulledEntry({ write_name: 'edit_deck', args: edit_args })
    pull.mockResolvedValueOnce({ entries: log([move, edit]), has_more: false })

    await sync.pass()

    expect(await cardRow(id)).toEqual(before)
    expect((await snapshot()).decks).toEqual([expect.objectContaining({ title: 'After' })])
  })
})
