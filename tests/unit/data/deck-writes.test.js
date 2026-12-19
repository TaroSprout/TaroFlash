import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

const { sendChangesMock } = vi.hoisted(() => ({ sendChangesMock: vi.fn() }))

vi.mock('@/api/changes', () => ({ sendChanges: sendChangesMock }))

import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createChanges, createWriteRegistry, sendBatch } from '@/sync'
import { deckWrites } from '@/data/decks'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const CREATED = '2026-12-18T10:00:00.000Z'
const EDITED = '2026-12-18T11:00:00.000Z'
const { create, edit, delete: remove, createChange, editChange, deleteChange } = deckWrites

let db
let changes

function deckRows() {
  return db.query('select * from decks order by id')
}

async function deckRow(id) {
  const [row] = await db.query('select * from decks where id = ?', [id])
  return row
}

async function addDeck(fields = {}, member_id = MEMBER) {
  const made = await createChange(db, member_id, fields)
  await changes.run(create, made)
  return made
}

async function seedChildren(deck_id, tag) {
  const card_id = `card-${tag}`
  await db.exec(
    'insert into cards (id, deck_id, member_id, created_at, rank) values (?, ?, ?, ?, ?)',
    [card_id, deck_id, MEMBER, CREATED, 'a0']
  )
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

async function replay(entries) {
  const registry = createWriteRegistry()
  registry.register(deckWrites.all)

  for (const entry of entries) {
    const { write } = registry.find(entry.write_name, entry.format)
    await db.transaction((tx) => write.apply(tx, entry.args, entry.member_id))
  }
}

beforeEach(async () => {
  db = openNodeDatabase()
  await upgradeDatabase(db, changeUpgrades)
  changes = createChanges(db, deckWrites.all)
})

afterEach(async () => {
  vi.useRealTimers()
  await db.close()
})

describe('creating a deck', () => {
  test('inserts the member deck with its time and a rank 1000 above the member highest', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(CREATED))

    const made = await createChange(db, MEMBER, { title: 'Spanish' })
    const result = await changes.run(create, made)

    expect(made.args).toMatchObject({ created_at: CREATED, fields: { rank: 1000 } })
    const row = await deckRow(made.args.id)
    expect(row).toMatchObject({ member_id: MEMBER, rank: 1000, title: 'Spanish' })
    expect(result.tables).toEqual(['decks'])
    expect(await unsentIds(changes, MEMBER)).toEqual([made.change_id])

    await addDeck({}, OTHER)
    const second = await createChange(db, MEMBER, {})
    expect(second.args.fields.rank).toBe(2000)
  })

  test('an id that already exists is left as it was', async () => {
    const made = await addDeck({ title: 'First' })
    const fields = { title: 'Second', rank: 1 }
    const again = { ...made, change_id: 'again', args: { ...made.args, fields } }

    const result = await changes.run(create, again)

    expect(result.tables).toEqual([])
    expect(await deckRow(made.args.id)).toMatchObject({ title: 'First', rank: 1000 })
  })
})

describe('editing a deck', () => {
  test('changes only the named deck fields and stamps the edit time', async () => {
    const made = await addDeck({ title: 'Old', description: 'Kept' })
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(EDITED))
    const fields = { title: 'New', is_public: true, member_id: OTHER, rank: 1 }

    const change = editChange(MEMBER, made.args.id, fields)
    const result = await changes.run(edit, change)

    const row = await deckRow(made.args.id)
    expect(row).toMatchObject({ title: 'New', description: 'Kept', updated_at: EDITED })
    expect(row).toMatchObject({ is_public: 0, member_id: MEMBER, rank: 1000 })
    expect(result.tables).toEqual(['decks'])
    expect(await unsentIds(changes, MEMBER)).toEqual([made.change_id, change.change_id])
  })

  test('a missing deck or another member deck changes nothing but is still logged', async () => {
    const theirs = await addDeck({ title: 'Theirs' }, OTHER)
    const before = await deckRows()

    const missing = await changes.run(edit, editChange(MEMBER, 'missing', { title: 'Mine' }))
    const other = await changes.run(edit, editChange(MEMBER, theirs.args.id, { title: 'Mine' }))

    expect(missing).toMatchObject({ tables: [], logged: true })
    expect(other).toMatchObject({ tables: [], logged: true })
    expect(await deckRows()).toEqual(before)
  })
})

describe('deleting a deck', () => {
  test('removes the deck with its cards, reviews and review logs only, once', async () => {
    const gone = await addDeck({ title: 'Gone' })
    const kept = await addDeck({ title: 'Kept' })
    await seedChildren(gone.args.id, 'gone')
    await seedChildren(kept.args.id, 'kept')

    const removal = deleteChange(MEMBER, gone.args.id)
    const result = await changes.run(remove, removal)

    expect(result.tables).toEqual(['decks', 'cards', 'reviews', 'review_logs'])
    expect(await db.query('select id from decks')).toEqual([{ id: kept.args.id }])
    expect(await db.query('select id from cards')).toEqual([{ id: 'card-kept' }])
    expect(await db.query('select card_id from reviews')).toEqual([{ card_id: 'card-kept' }])
    expect(await db.query('select id from review_logs')).toEqual([{ id: 'log-kept' }])
    expect(await unsentIds(changes, MEMBER)).toContain(removal.change_id)

    const again = await changes.run(remove, deleteChange(MEMBER, gone.args.id))
    expect(again).toMatchObject({ tables: [], logged: true })
  })
})

describe('replaying the log', () => {
  test('creates, an edit and a delete applied again land the same rows, on this device or an empty one', async () => {
    const kept = await addDeck({ title: 'Kept', description: 'First' })
    const made = await addDeck({ title: 'One' })
    await changes.run(edit, editChange(MEMBER, kept.args.id, { title: 'Two' }))
    await changes.run(remove, deleteChange(MEMBER, made.args.id))
    const entries = await changes.readUnsent(MEMBER)
    const before = await deckRows()

    await replay(entries)
    const replayed = await deckRows()
    await db.exec('delete from decks')
    await replay(entries)

    expect(replayed).toEqual(before)
    expect(await deckRows()).toEqual(before)
  })
})

describe('sending deck writes', () => {
  test('a create rides the same queue to the server log', async () => {
    const made = await addDeck({ title: 'Sent' })
    sendChangesMock.mockResolvedValue([{ change_id: made.change_id, seq: 1 }])

    await sendBatch(changes, MEMBER, () => true)

    expect(sendChangesMock.mock.calls[0][0]).toEqual([
      { change_id: made.change_id, write_name: 'create_deck', format: 1, args: made.args }
    ])
  })
})
