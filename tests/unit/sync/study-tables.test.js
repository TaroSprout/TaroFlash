import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { sendChangesMock } = vi.hoisted(() => ({ sendChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ sendChanges: sendChangesMock }))

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createChanges, defineWrite, newChangeId, sendBatch } from '@/sync'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { sentIds, unsentIds } from '@tests/helpers/unsent-changes.js'

const STUDY_TABLES = ['decks', 'cards', 'reviews', 'review_logs']

const DECK_A = '0193b3a0-0000-7000-8000-00000000000a'
const DECK_B = '0193b3a0-0000-7000-8000-00000000000b'
const CARD_A1 = '0193b3a0-0000-7000-8000-0000000000a1'
const CARD_A2 = '0193b3a0-0000-7000-8000-0000000000a2'
const CARD_B1 = '0193b3a0-0000-7000-8000-0000000000b1'
const UNKNOWN = '0193b3a0-0000-7000-8000-ffffffffffff'

const MEMBER = 'member-a'
const CREATED = '2026-12-18T10:00:00.000Z'
const FIRST_REVIEW = '2026-12-18T10:05:00.000Z'
const SECOND_REVIEW = '2026-12-19T10:05:00.000Z'

const addNote = defineWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return ['notes']
})

let db
let logSeq = 0

function insertDeck(id, member_id = MEMBER) {
  return db.exec('insert into decks (id, member_id, created_at, rank) values (?, ?, ?, ?)', [
    id,
    member_id,
    CREATED,
    1
  ])
}

function insertCard(id, deck_id, member_id = MEMBER) {
  return db.exec(
    'insert into cards (id, deck_id, member_id, created_at, rank) values (?, ?, ?, ?, ?)',
    [id, deck_id, member_id, CREATED, 'a0']
  )
}

function insertReview(card_id, member_id = MEMBER) {
  return db.exec('insert into reviews (card_id, member_id, created_at) values (?, ?, ?)', [
    card_id,
    member_id,
    CREATED
  ])
}

function insertLog(card_id, member_id = MEMBER, review = FIRST_REVIEW) {
  logSeq += 1
  const id = `0193b3a0-0000-7000-9000-${String(logSeq).padStart(12, '0')}`

  return db.exec(
    'insert into review_logs (id, card_id, member_id, created_at, rating, state, due, review) values (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, card_id, member_id, CREATED, 3, 2, SECOND_REVIEW, review]
  )
}

async function count(table) {
  const [row] = await db.query(`select count(*) as total from ${table}`)
  return row.total
}

async function tableNames() {
  const rows = await db.query("select name from sqlite_master where type = 'table'")
  return rows.map((row) => row.name)
}

async function columnInfo(table, column) {
  const rows = await db.query(`PRAGMA table_info(${table})`)
  return rows.find((row) => row.name === column)
}

async function seedTwoDecks() {
  await insertDeck(DECK_A)
  await insertDeck(DECK_B)
  await insertCard(CARD_A1, DECK_A)
  await insertCard(CARD_A2, DECK_A)
  await insertCard(CARD_B1, DECK_B)
  await insertReview(CARD_A1)
  await insertReview(CARD_A2)
  await insertReview(CARD_B1)
  await insertLog(CARD_A1)
  await insertLog(CARD_A2)
  await insertLog(CARD_B1)
}

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }, index) => ({ change_id, seq: index + 1 })))
}

describe('fresh database', () => {
  beforeEach(async () => {
    db = openNodeDatabase()
    await upgradeDatabase(db, changeUpgrades)
  })

  afterEach(async () => {
    await db.close()
  })

  test('has empty decks, cards, reviews and review_logs', async () => {
    const names = await tableNames()

    expect(names).toEqual(expect.arrayContaining(STUDY_TABLES))
    for (const table of STUDY_TABLES) expect(await count(table)).toBe(0)
    expect(await readPragma(db, 'user_version')).toBe(changeUpgrades.length)
  })

  test('deck and card ids are text primary keys', async () => {
    const deck_id = await columnInfo('decks', 'id')
    const card_id = await columnInfo('cards', 'id')

    expect(deck_id).toMatchObject({ type: 'TEXT', pk: 1 })
    expect(card_id).toMatchObject({ type: 'TEXT', pk: 1 })
  })
})

describe('upgrading from version 1', () => {
  let dir
  let path
  let change_id

  beforeEach(async () => {
    sendChangesMock.mockReset()
    sendChangesMock.mockImplementation(echo)
    dir = mkdtempSync(join(tmpdir(), 'study-tables-'))
    path = join(dir, 'device.db')

    const old_db = openNodeDatabase(path)
    await upgradeDatabase(old_db, changeUpgrades.slice(0, 1))
    await old_db.exec('create table notes (body text)')
    change_id = newChangeId()
    await createChanges(old_db, [addNote]).run(addNote, {
      change_id,
      member_id: MEMBER,
      args: { body: 'kept' }
    })
    await old_db.close()

    db = openNodeDatabase(path)
    await upgradeDatabase(db, changeUpgrades)
  })

  afterEach(async () => {
    await db.close()
    rmSync(dir, { recursive: true, force: true })
  })

  test('keeps unsent changes and adds the study tables', async () => {
    const changes = createChanges(db, [addNote])

    expect(await unsentIds(changes)).toEqual([change_id])
    expect(await readPragma(db, 'user_version')).toBe(changeUpgrades.length)
    expect(await tableNames()).toEqual(expect.arrayContaining(STUDY_TABLES))
  })

  test('upgraded unsent changes still send', async () => {
    const changes = createChanges(db, [addNote])

    await sendBatch(changes, MEMBER, () => true)

    expect(sentIds(sendChangesMock)).toEqual([change_id])
    expect(await unsentIds(changes)).toEqual([])
  })
})

describe('rules', () => {
  beforeEach(async () => {
    logSeq = 0
    db = openNodeDatabase()
    await upgradeDatabase(db, changeUpgrades)
  })

  afterEach(async () => {
    await db.close()
  })

  test('every table requires a member', async () => {
    await expect(insertDeck(DECK_A, null)).rejects.toThrow('NOT NULL constraint failed')

    await insertDeck(DECK_A)
    await expect(insertCard(CARD_A1, DECK_A, null)).rejects.toThrow('NOT NULL constraint failed')

    await insertCard(CARD_A1, DECK_A)
    await expect(insertReview(CARD_A1, null)).rejects.toThrow('NOT NULL constraint failed')
    await expect(insertLog(CARD_A1, null)).rejects.toThrow('NOT NULL constraint failed')
  })

  test('deleting a deck removes its cards, reviews and logs only', async () => {
    await seedTwoDecks()

    await db.exec('delete from decks where id = ?', [DECK_A])

    expect(await count('cards')).toBe(1)
    expect(await count('reviews')).toBe(1)
    expect(await count('review_logs')).toBe(1)
    expect(await db.query('select card_id from reviews')).toEqual([{ card_id: CARD_B1 }])
  })

  test('deleting every deck empties cards, reviews and logs', async () => {
    await seedTwoDecks()

    await db.exec('delete from decks')

    expect(await count('cards')).toBe(0)
    expect(await count('reviews')).toBe(0)
    expect(await count('review_logs')).toBe(0)
  })

  test('a card has one review', async () => {
    await insertDeck(DECK_A)
    await insertCard(CARD_A1, DECK_A)
    await insertReview(CARD_A1)

    await expect(insertReview(CARD_A1)).rejects.toThrow('UNIQUE constraint failed')
  })

  test('a member logs one review per card per instant', async () => {
    await insertDeck(DECK_A)
    await insertCard(CARD_A1, DECK_A)
    await insertLog(CARD_A1, MEMBER, FIRST_REVIEW)

    await expect(insertLog(CARD_A1, MEMBER, FIRST_REVIEW)).rejects.toThrow(
      'UNIQUE constraint failed'
    )

    await insertLog(CARD_A1, MEMBER, SECOND_REVIEW)
    expect(await count('review_logs')).toBe(2)
  })

  test('rows with a missing parent are refused', async () => {
    await expect(insertCard(CARD_A1, UNKNOWN)).rejects.toThrow('FOREIGN KEY constraint failed')
    await expect(insertReview(UNKNOWN)).rejects.toThrow('FOREIGN KEY constraint failed')
    await expect(insertLog(UNKNOWN)).rejects.toThrow('FOREIGN KEY constraint failed')
  })

  test('seeded rows pass the foreign-key check', async () => {
    await seedTwoDecks()

    expect(await db.query('PRAGMA foreign_key_check')).toEqual([])
  })
})
