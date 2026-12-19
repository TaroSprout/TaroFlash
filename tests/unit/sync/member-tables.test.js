import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createDeviceEngine, sendBatch } from '@/sync'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { tableNames } from '@tests/helpers/query-rows.js'
import { sentIds, unsentIds } from '@tests/helpers/unsent-changes.js'

const sendMock = vi.fn()

const MEMBER_TABLES = ['study_sessions', 'runs', 'card_mods']
const STUDY_TABLES = ['decks', 'cards', 'reviews', 'review_logs']

const DECK_A = '0193b3a0-0000-7000-8000-00000000000a'
const DECK_B = '0193b3a0-0000-7000-8000-00000000000b'
const CARD_A1 = '0193b3a0-0000-7000-8000-0000000000a1'
const CARD_A2 = '0193b3a0-0000-7000-8000-0000000000a2'
const CARD_B1 = '0193b3a0-0000-7000-8000-0000000000b1'
const UNKNOWN = '0193b3a0-0000-7000-8000-ffffffffffff'

const MEMBER = 'member-a'
const OTHER_MEMBER = 'member-b'
const CREATED = '2026-12-18T10:00:00.000Z'

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.exec('insert into notes (body) values (?)', [args.body])
  return ['notes']
})

let db

function insertRow(table, row) {
  const columns = Object.keys(row)
  const slots = columns.map(() => '?').join(', ')

  return db.exec(
    `insert into ${table} (${columns.join(', ')}) values (${slots})`,
    Object.values(row)
  )
}

function insertDeck(id) {
  return insertRow('decks', { id, member_id: MEMBER, created_at: CREATED, rank: 'a0' })
}

function insertCard(id, deck_id) {
  return insertRow('cards', { id, deck_id, member_id: MEMBER, created_at: CREATED, rank: 'a0' })
}

function insertSession(id, member_id = MEMBER) {
  return insertRow('study_sessions', { id, member_id, created_at: CREATED })
}

function insertRun(member_id = MEMBER) {
  return insertRow('runs', { member_id, updated_at: CREATED })
}

function insertMod(id, card_id, { member_id = MEMBER, key = 'foil' } = {}) {
  return insertRow('card_mods', { id, card_id, member_id, created_at: CREATED, key, temporary: 0 })
}

async function count(table) {
  const [row] = await db.query(`select count(*) as total from ${table}`)
  return row.total
}

async function seedModdedCards() {
  await insertDeck(DECK_A)
  await insertDeck(DECK_B)
  await insertCard(CARD_A1, DECK_A)
  await insertCard(CARD_A2, DECK_A)
  await insertCard(CARD_B1, DECK_B)
  await insertMod('mod-a1', CARD_A1)
  await insertMod('mod-a2', CARD_A2)
  await insertMod('mod-b1', CARD_B1)
}

function echo(outgoing) {
  return Promise.resolve(outgoing.map(({ change_id }, index) => ({ change_id, seq: index + 1 })))
}

describe('fresh database', () => {
  beforeEach(async () => {
    db = openNodeDatabase()
    await upgradeDatabase(db, changeUpgrades())
  })

  afterEach(async () => {
    await db.close()
  })

  test('has empty study session, run and card mod tables beside the study tables', async () => {
    const names = await tableNames(db)

    expect(names).toEqual(expect.arrayContaining([...STUDY_TABLES, ...MEMBER_TABLES]))
    for (const table of MEMBER_TABLES) expect(await count(table)).toBe(0)
    expect(await readPragma(db, 'user_version')).toBe(changeUpgrades().length)
  })
})

describe('upgrading from version 4', () => {
  let dir
  let change_id

  beforeEach(async () => {
    sendMock.mockReset()
    sendMock.mockImplementation(echo)
    dir = mkdtempSync(join(tmpdir(), 'member-tables-'))
    const path = join(dir, 'device.db')

    db = openNodeDatabase(path)
    await upgradeDatabase(db, changeUpgrades().slice(0, 4))
    await db.exec('create table notes (body text)')
    await insertDeck(DECK_A)
    await insertCard(CARD_A1, DECK_A)
    const kept = await createDeviceEngine(db, { addNote }).writes.addNote(MEMBER, { body: 'kept' })
    change_id = kept.change_id
    await db.close()

    db = openNodeDatabase(path)
    await upgradeDatabase(db, changeUpgrades())
  })

  afterEach(async () => {
    await db.close()
    rmSync(dir, { recursive: true, force: true })
  })

  test('keeps unsent changes and existing rows and adds the empty member tables', async () => {
    const changes = createDeviceEngine(db, { addNote }).sync

    expect(await unsentIds(changes)).toEqual([change_id])
    expect(await readPragma(db, 'user_version')).toBe(changeUpgrades().length)
    expect(await count('decks')).toBe(1)
    expect(await count('cards')).toBe(1)
    for (const table of MEMBER_TABLES) expect(await count(table)).toBe(0)
    expect(await db.query('pragma foreign_key_check')).toEqual([])
  })

  test('upgraded unsent changes still send', async () => {
    const changes = createDeviceEngine(db, { addNote }).sync

    await sendBatch(changes, sendMock)(MEMBER, () => true)

    expect(sentIds(sendMock)).toEqual([change_id])
    expect(await unsentIds(changes)).toEqual([])
  })
})

describe('rules', () => {
  beforeEach(async () => {
    db = openNodeDatabase()
    await upgradeDatabase(db, changeUpgrades())
  })

  afterEach(async () => {
    await db.close()
  })

  test('every member table requires a member', async () => {
    await insertDeck(DECK_A)
    await insertCard(CARD_A1, DECK_A)

    await expect(insertSession('session-1', null)).rejects.toThrow('NOT NULL constraint failed')
    await expect(insertRun(null)).rejects.toThrow('NOT NULL constraint failed')
    await expect(insertMod('mod-1', CARD_A1, { member_id: null })).rejects.toThrow(
      'NOT NULL constraint failed'
    )
  })

  test('a member has one run', async () => {
    await insertRun(MEMBER)

    await expect(insertRun(MEMBER)).rejects.toThrow('UNIQUE constraint failed')

    await insertRun(OTHER_MEMBER)
    expect(await count('runs')).toBe(2)
  })

  test('a new run starts at stage 1, tier 0, with no moons', async () => {
    await insertRun(MEMBER)

    expect(await db.query('select stage, tier, moons from runs')).toEqual([
      { stage: 1, tier: 0, moons: '[]' }
    ])
  })

  test('a mod on a card that does not exist is refused', async () => {
    await expect(insertMod('mod-1', UNKNOWN)).rejects.toThrow('FOREIGN KEY constraint failed')
  })

  test('a card holds each mod once', async () => {
    await insertDeck(DECK_A)
    await insertCard(CARD_A1, DECK_A)
    await insertCard(CARD_A2, DECK_A)
    await insertMod('mod-1', CARD_A1)

    await expect(insertMod('mod-2', CARD_A1)).rejects.toThrow('UNIQUE constraint failed')

    await insertMod('mod-3', CARD_A2)
    expect(await count('card_mods')).toBe(2)
  })

  test('deleting a card removes its mods only', async () => {
    await seedModdedCards()

    await db.exec('delete from cards where id = ?', [CARD_A1])

    expect(await db.query('select id from card_mods order by id')).toEqual([
      { id: 'mod-a2' },
      { id: 'mod-b1' }
    ])
  })

  test('deleting a deck removes its cards mods only', async () => {
    await seedModdedCards()

    await db.exec('delete from decks where id = ?', [DECK_A])

    expect(await db.query('select id from card_mods')).toEqual([{ id: 'mod-b1' }])
  })
})
