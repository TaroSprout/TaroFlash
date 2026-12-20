import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { sql } from 'drizzle-orm'

import { upgradeDatabase } from '@/platform/database/upgrade'
import { createDeviceEngine } from '@/sync/engine'
import { changeUpgrades } from '@/sync/upgrades'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'
import { notes } from '@tests/helpers/note-tables.js'
import { tableNames } from '@tests/helpers/query-rows.js'
import { lastUnsentId, sentIds, unsentIds } from '@tests/helpers/unsent-changes.js'
import {
  CARD_A1,
  CARD_A2,
  CARD_B1,
  DECK_A,
  insertCard,
  insertDeck,
  insertMod,
  insertRun,
  insertSession,
  seedTwoDecks
} from '@tests/helpers/study-rows.js'

const sendMock = vi.fn()
const pullMock = vi.fn()

const MEMBER_TABLES = ['study_sessions', 'runs', 'card_mods']
const STUDY_TABLES = ['decks', 'cards', 'reviews', 'review_logs']

const UNKNOWN = '0193b3a0-0000-7000-8000-ffffffffffff'

const MEMBER = 'member-a'
const OTHER_MEMBER = 'member-b'

const addNote = passThroughWrite('add_note', 1, async (tx, args) => {
  await tx.run(sql`insert into notes (body) values (${args.body})`)
})

let db

async function count(table) {
  const [row] = await db.query(`select count(*) as total from ${table}`)
  return row.total
}

async function seedModdedCards() {
  await seedTwoDecks(db)
  await insertMod(db, 'mod-a1', CARD_A1)
  await insertMod(db, 'mod-a2', CARD_A2)
  await insertMod(db, 'mod-b1', CARD_B1)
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
    pullMock.mockReset()
    pullMock.mockResolvedValue({ entries: [], has_more: false })
    dir = mkdtempSync(join(tmpdir(), 'member-tables-'))
    const path = join(dir, 'device.db')

    db = openNodeDatabase(path)
    await upgradeDatabase(db, changeUpgrades().slice(0, 4))
    await db.exec('create table notes (body text)')
    await insertDeck(db, DECK_A)
    await insertCard(db, CARD_A1, DECK_A)
    await createDeviceEngine(db, {
      writes: { addNote },
      tables: [notes]
    }).writes.addNote(MEMBER, { body: 'kept' })
    change_id = await lastUnsentId(db, MEMBER)
    await db.close()

    db = openNodeDatabase(path)
    await upgradeDatabase(db, changeUpgrades())
  })

  afterEach(async () => {
    await db.close()
    rmSync(dir, { recursive: true, force: true })
  })

  test('keeps unsent changes and existing rows and adds the empty member tables', async () => {
    expect(await unsentIds(db)).toEqual([change_id])
    expect(await readPragma(db, 'user_version')).toBe(changeUpgrades().length)
    expect(await count('decks')).toBe(1)
    expect(await count('cards')).toBe(1)
    for (const table of MEMBER_TABLES) expect(await count(table)).toBe(0)
    expect(await db.query('pragma foreign_key_check')).toEqual([])
  })

  test('upgraded unsent changes still send', async () => {
    const engine = createDeviceEngine(db, { writes: { addNote }, tables: [notes] })
    const sync = startFakeSync(engine, { send: sendMock, pull: pullMock })

    await sync.follow(MEMBER)
    sync.stop()

    expect(sentIds(sendMock)).toEqual([change_id])
    expect(await unsentIds(db)).toEqual([])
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
    await insertDeck(db, DECK_A)
    await insertCard(db, CARD_A1, DECK_A)

    await expect(insertSession(db, 'session-1', null)).rejects.toThrow('NOT NULL constraint failed')
    await expect(insertRun(db, null)).rejects.toThrow('NOT NULL constraint failed')
    await expect(insertMod(db, 'mod-1', CARD_A1, { member_id: null })).rejects.toThrow(
      'NOT NULL constraint failed'
    )
  })

  test('a member has one run', async () => {
    await insertRun(db, MEMBER)

    await expect(insertRun(db, MEMBER)).rejects.toThrow('UNIQUE constraint failed')

    await insertRun(db, OTHER_MEMBER)
    expect(await count('runs')).toBe(2)
  })

  test('a new run starts at stage 1, tier 0, with no moons', async () => {
    await insertRun(db, MEMBER)

    expect(await db.query('select stage, tier, moons from runs')).toEqual([
      { stage: 1, tier: 0, moons: '[]' }
    ])
  })

  test('a mod on a card that does not exist is refused', async () => {
    await expect(insertMod(db, 'mod-1', UNKNOWN)).rejects.toThrow('FOREIGN KEY constraint failed')
  })

  test('a card holds each mod once', async () => {
    await insertDeck(db, DECK_A)
    await insertCard(db, CARD_A1, DECK_A)
    await insertCard(db, CARD_A2, DECK_A)
    await insertMod(db, 'mod-1', CARD_A1)

    await expect(insertMod(db, 'mod-2', CARD_A1)).rejects.toThrow('UNIQUE constraint failed')

    await insertMod(db, 'mod-3', CARD_A2)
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
