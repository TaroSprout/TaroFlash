import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { deviceTables } from '@/data/device-tables'
import { deckList } from '@/data/decks'
import { rankBetween } from '@/data/rank'
import { loggedEntry, openDeviceEngine, replayEntries } from '@tests/helpers/device-engine.js'
import { firstRow } from '@tests/helpers/query-rows.js'
import { pulledEntry, sentLog } from '@tests/helpers/pulled-entry.js'
import { startFakeSync } from '@tests/helpers/fake-sync.js'
import { unsentEntries, unsentIds } from '@tests/helpers/unsent-changes.js'
import { insertCard, seedCardHistory } from '@tests/helpers/study-rows.js'
import { liveIds, watchTouched } from '@tests/helpers/watch-probes.js'

const sendMock = vi.fn()
const pullMock = vi.fn()

const MEMBER = 'member-a'
const OTHER = 'member-b'
const CREATED = '2026-12-18T10:00:00.000Z'
const EDITED = '2026-12-18T11:00:00.000Z'

let db
let engine
let device
let writes
let sync

function deckRows() {
  return db.query('select * from decks order by id')
}

function deckRow(id) {
  return firstRow(db, 'select * from decks where id = ?', [id])
}

async function addDeck(fields = {}, member_id = MEMBER) {
  await writes.createDeck(member_id, fields)
  const { change_id, args } = await loggedEntry(device, member_id)
  return { change_id, args }
}

function watchDeviceTables() {
  return watchTouched(engine, deviceTables)
}

async function seedChildren(deck_id, tag) {
  await insertCard(db, `card-${tag}`, deck_id)
  await seedCardHistory(db, `card-${tag}`, tag)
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

describe('creating a deck', () => {
  test('hands back the id of the deck it saved', async () => {
    const created = await writes.createDeck(MEMBER, { title: 'Spanish' })

    expect(created).toEqual({ id: expect.any(String) })
    expect(await deckRow(created.id)).toMatchObject({ title: 'Spanish', member_id: MEMBER })
  })

  test('inserts the member deck with its time and a rank key after the member highest', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(CREATED))
    const touched = watchDeviceTables()

    const made = await addDeck({ title: 'Spanish' })

    const first_rank = rankBetween({ prev: null, next: null })
    expect(made.args).toMatchObject({ created_at: CREATED, fields: { rank: first_rank } })
    const row = await deckRow(made.args.id)
    expect(row).toMatchObject({ member_id: MEMBER, rank: first_rank, title: 'Spanish' })
    expect(touched.names()).toEqual(['decks'])
    expect(await unsentIds(db, MEMBER)).toEqual([made.change_id])

    await addDeck({}, OTHER)
    const second = await addDeck({})
    expect(second.args.fields.rank).toBe(rankBetween({ prev: first_rank, next: null }))
    expect(second.args.fields.rank > first_rank).toBe(true)
  })

  test('two creates fired together get distinct ranks in call order', async () => {
    await Promise.all([
      writes.createDeck(MEMBER, { title: 'First' }),
      writes.createDeck(MEMBER, { title: 'Second' })
    ])

    const [first, second] = await unsentEntries(db, MEMBER)
    const first_args = first.args
    const second_args = second.args
    const first_rank = rankBetween({ prev: null, next: null })
    const second_rank = rankBetween({ prev: first_rank, next: null })
    expect([first_args.fields.rank, second_args.fields.rank]).toEqual([first_rank, second_rank])
  })

  test('fields outside the editable set are dropped before they are logged', async () => {
    const made = await addDeck({ title: 'Mine', member_id: OTHER, is_public: true })

    expect(made.args.fields).toEqual({
      title: 'Mine',
      rank: rankBetween({ prev: null, next: null })
    })
    const row = await deckRow(made.args.id)
    expect(row).toMatchObject({ member_id: MEMBER })
    expect(row).not.toHaveProperty('is_public')
  })

  test('decks created one after another list in creation order', async () => {
    const made = []
    for (const title of ['One', 'Two', 'Three', 'Four']) made.push(await addDeck({ title }))

    const listed = await db.query('select id from decks where member_id = ? order by rank', [
      MEMBER
    ])

    expect(listed.map(({ id }) => id)).toEqual(made.map(({ args }) => args.id))
  })

  test('a deck with no neighbours shows last in the live deck list', async () => {
    const first = await addDeck({ title: 'First' })
    const second = await addDeck({ title: 'Second' })

    const last = await addDeck({ title: 'Last', after: null, before: null })

    const listed = await liveIds(engine, deckList, MEMBER)
    expect(listed).toEqual([first.args.id, second.args.id, last.args.id])
  })

  test('a deck between two decks sorts between them in the live deck list', async () => {
    const first = await addDeck({ title: 'First' })
    const last = await addDeck({ title: 'Last' })

    const middle = await addDeck({ title: 'Middle', after: first.args.id, before: last.args.id })

    const listed = await liveIds(engine, deckList, MEMBER)
    expect(listed).toEqual([first.args.id, middle.args.id, last.args.id])
    expect(middle.args.fields).not.toHaveProperty('after')
    expect(middle.args.fields).not.toHaveProperty('before')
  })

  test('a neighbour that is missing or another member deck rejects with nothing new', async () => {
    await addDeck({ title: 'Mine' })
    const theirs = await addDeck({ title: 'Theirs' }, OTHER)
    const before_rows = await deckRows()
    const before_unsent = await unsentIds(db, MEMBER)
    const touched = watchDeviceTables()

    const missing = writes.createDeck(MEMBER, { title: 'A', after: 'missing', before: null })
    const foreign = writes.createDeck(MEMBER, { title: 'B', after: null, before: theirs.args.id })

    await expect(missing).rejects.toThrow()
    await expect(foreign).rejects.toThrow()
    expect(await deckRows()).toEqual(before_rows)
    expect(await unsentIds(db, MEMBER)).toEqual(before_unsent)
    expect(touched.names()).toEqual([])
  })

  test('an id that already exists is left as it was', async () => {
    const made = await addDeck({ title: 'First' })
    const fields = { title: 'Second', rank: 'z0' }
    const again = { ...made.args, fields }
    const log = sentLog(sendMock)
    pullMock.mockImplementationOnce(async () => ({ entries: log(), has_more: false }))

    await startSync().follow(MEMBER)
    const touched = watchDeviceTables()
    const pulled = pulledEntry({ write_name: 'create_deck', args: again })
    pullMock.mockResolvedValueOnce({ entries: log([pulled]), has_more: false })

    await sync.pass()

    expect(touched.names()).toEqual([])
    expect(await deckRow(made.args.id)).toMatchObject({
      title: 'First',
      rank: made.args.fields.rank
    })
  })
})

describe('editing a deck', () => {
  test('changes only the named deck fields and stamps the edit time', async () => {
    const made = await addDeck({ title: 'Old', description: 'Kept' })
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(EDITED))
    const fields = { title: 'New', is_public: true, member_id: OTHER, rank: 'z0' }
    const touched = watchDeviceTables()

    await writes.editDeck(MEMBER, { id: made.args.id, fields })
    const edit = await loggedEntry(device, MEMBER)

    const row = await deckRow(made.args.id)
    expect(row).toMatchObject({ title: 'New', description: 'Kept', updated_at: EDITED })
    expect(row).toMatchObject({ member_id: MEMBER, rank: made.args.fields.rank })
    expect(row).not.toHaveProperty('is_public')
    expect(touched.names()).toEqual(['decks'])
    expect(await unsentIds(db, MEMBER)).toEqual([made.change_id, edit.change_id])
    expect(edit.args).toEqual({
      id: made.args.id,
      updated_at: EDITED,
      fields: { title: 'New' }
    })
  })

  test('a missing deck or another member deck changes nothing but is still logged', async () => {
    const theirs = await addDeck({ title: 'Theirs' }, OTHER)
    const before = await deckRows()
    const touched = watchDeviceTables()

    await writes.editDeck(MEMBER, { id: 'missing', fields: { title: 'Mine' } })
    await writes.editDeck(MEMBER, { id: theirs.args.id, fields: { title: 'Mine' } })

    expect(touched.names()).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(2)
    expect(await deckRows()).toEqual(before)
  })
})

describe('deleting a deck', () => {
  test('removes the deck with its cards, reviews, review logs and mods only, once', async () => {
    const gone = await addDeck({ title: 'Gone' })
    const kept = await addDeck({ title: 'Kept' })
    await seedChildren(gone.args.id, 'gone')
    await seedChildren(kept.args.id, 'kept')
    const touched = watchDeviceTables()

    await writes.deleteDeck(MEMBER, { id: gone.args.id })

    expect(touched.names()).toEqual(['card_mods', 'cards', 'decks', 'review_logs', 'reviews'])
    expect(await db.query('select id from decks')).toEqual([{ id: kept.args.id }])
    expect(await db.query('select id from cards')).toEqual([{ id: 'card-kept' }])
    expect(await db.query('select card_id from reviews')).toEqual([{ card_id: 'card-kept' }])
    expect(await db.query('select id from review_logs')).toEqual([{ id: 'log-kept' }])
    expect(await db.query('select id from card_mods')).toEqual([{ id: 'mod-kept' }])
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)

    touched.reset()
    await writes.deleteDeck(MEMBER, { id: gone.args.id })
    expect(touched.names()).toEqual([])
    expect(await unsentIds(db, MEMBER)).toHaveLength(4)
  })

  test('removing a deck with no cards announces the deck table only', async () => {
    const empty = await addDeck({ title: 'Empty' })
    const touched = watchDeviceTables()

    await writes.deleteDeck(MEMBER, { id: empty.args.id })

    expect(touched.names()).toEqual(['decks'])
    expect(await deckRows()).toEqual([])
  })
})

describe('member isolation', () => {
  test('each member ranks from their own decks and sees only their own rows', async () => {
    await addDeck({ title: 'A1' })
    await addDeck({ title: 'A2' })
    const theirs = await addDeck({ title: 'B1' }, OTHER)

    expect(theirs.args.fields.rank).toBe(rankBetween({ prev: null, next: null }))
    expect(await unsentIds(db, OTHER)).toEqual([theirs.change_id])
  })
})

describe('replaying the log', () => {
  test('creates, an edit and a delete applied again land the same rows, on this device or an empty one', async () => {
    const kept = await addDeck({ title: 'Kept', description: 'First' })
    const made = await addDeck({ title: 'One' })
    await writes.editDeck(MEMBER, { id: kept.args.id, fields: { title: 'Two' } })
    await writes.deleteDeck(MEMBER, { id: made.args.id })
    const entries = await unsentEntries(db, MEMBER)
    const before = await deckRows()

    await replayEntries(db, entries)
    const replayed = await deckRows()
    await db.exec('delete from decks')
    await replayEntries(db, entries)

    expect(replayed).toEqual(before)
    expect(await deckRows()).toEqual(before)
  })
})

describe('sending deck writes', () => {
  test('a create rides the same queue to the server log', async () => {
    const made = await addDeck({ title: 'Sent' })

    await startSync().follow(MEMBER)

    expect(sendMock.mock.calls[0][0]).toEqual([
      { change_id: made.change_id, write_name: 'create_deck', format: 1, args: made.args }
    ])
  })
})
