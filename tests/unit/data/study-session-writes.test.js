import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { readUnsent } from '@/sync/unsent'
import { deviceTables } from '@/data/device-tables'
import { openDeviceEngine, replayEntries } from '@tests/helpers/device-engine.js'
import { firstRow } from '@tests/helpers/query-rows.js'
import { unsentIds } from '@tests/helpers/unsent-changes.js'
import { watchTouched } from '@tests/helpers/watch-probes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const STARTED = '2026-12-20T10:00:00.000Z'
const RECORDED = '2026-12-20T10:05:00.000Z'
const CLOSED = '2026-12-20T10:10:00.000Z'
const LATER = '2026-12-20T11:00:00.000Z'

let db
let engine
let writes

function at(time) {
  vi.setSystemTime(new Date(time))
}

function sessionRow(id) {
  return firstRow(db, 'select * from study_sessions where id = ?', [id])
}

async function runRow(member_id = MEMBER) {
  const row = await firstRow(db, 'select * from runs where member_id = ?', [member_id])
  return row && { ...row, moons: JSON.parse(row.moons) }
}

function seedRun(fields, member_id = MEMBER) {
  const { stage, tier, moons = [] } = fields
  return db.exec(
    'insert into runs (member_id, stage, tier, moons, updated_at) values (?, ?, ?, ?, ?)',
    [member_id, stage, tier, JSON.stringify(moons), STARTED]
  )
}

async function startSession(member_id = MEMBER) {
  const { session_id } = await writes.startSession(member_id, {})
  return session_id
}

function recordRound(session_id, cleared, member_id = MEMBER) {
  return writes.recordRound(member_id, { session_id, target: 40, score: 52.5, cleared })
}

async function touchedBy(write) {
  const touched = watchTouched(engine, deviceTables)
  await write()
  return touched.names()
}

async function rowsOf(table) {
  return db.query(`select * from ${table} order by 1`)
}

beforeEach(async () => {
  ;({ db, engine } = await openDeviceEngine())
  writes = engine.writes
  vi.useFakeTimers({ toFake: ['Date'] })
  at(STARTED)
})

afterEach(async () => {
  vi.useRealTimers()
  await db.close()
})

describe('starting a session', () => {
  test('hands back only the new session id, a UUIDv7', async () => {
    const response = await writes.startSession(MEMBER, {})

    expect(Object.keys(response)).toEqual(['session_id'])
    expect(response.session_id[14]).toBe('7')
  })

  test('stores the member session with its start time and logs the change once', async () => {
    let session_id
    const touched = await touchedBy(async () => (session_id = await startSession()))

    expect(touched).toEqual(['study_sessions'])
    expect(await sessionRow(session_id)).toMatchObject({
      member_id: MEMBER,
      created_at: STARTED,
      closed_at: null,
      round_recorded_at: null
    })
    const entries = await readUnsent(db, MEMBER)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      write_name: 'start_session',
      format: 1,
      args: { id: session_id, created_at: STARTED }
    })
  })
})

describe('closing a session', () => {
  test('stamps the close time once; a second close keeps the first and changes nothing', async () => {
    const session_id = await startSession()
    at(CLOSED)

    const first = await touchedBy(() => writes.closeSession(MEMBER, { session_id }))
    at(LATER)
    const second = await touchedBy(() => writes.closeSession(MEMBER, { session_id }))

    expect(first).toEqual(['study_sessions'])
    expect(second).toEqual([])
    expect(await sessionRow(session_id)).toMatchObject({ closed_at: CLOSED })
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)
  })

  test('a session this device does not have, or another member has, changes no row and is still logged', async () => {
    const theirs = await startSession(OTHER)
    const before = await rowsOf('study_sessions')

    const missing = await touchedBy(() => writes.closeSession(MEMBER, { session_id: 'missing' }))
    const foreign = await touchedBy(() => writes.closeSession(MEMBER, { session_id: theirs }))

    expect(missing).toEqual([])
    expect(foreign).toEqual([])
    expect(await rowsOf('study_sessions')).toEqual(before)
    expect(await unsentIds(db, MEMBER)).toHaveLength(2)
  })
})

describe('recording a round', () => {
  test('the first round stamps stage 1 on the session and starts the run', async () => {
    const session_id = await startSession()
    at(RECORDED)

    const touched = await touchedBy(() => recordRound(session_id, true))

    expect(touched).toEqual(['runs', 'study_sessions'])
    expect(await sessionRow(session_id)).toMatchObject({
      round_target: 40,
      round_score: 52.5,
      round_cleared: 1,
      round_stage: 1,
      round_recorded_at: RECORDED
    })
    expect(await runRow()).toEqual({
      member_id: MEMBER,
      stage: 2,
      tier: 0,
      moons: [],
      updated_at: RECORDED
    })
  })

  test('a clear on a boss stage climbs a stage and a tier', async () => {
    await seedRun({ stage: 3, tier: 0, moons: ['full_moon'] })
    const session_id = await startSession()

    await recordRound(session_id, true)

    expect(await sessionRow(session_id)).toMatchObject({ round_stage: 3 })
    expect(await runRow()).toMatchObject({ stage: 4, tier: 1, moons: ['full_moon'] })
  })

  test('a failed round sends the run back to stage 1 with no tier and no moons', async () => {
    await seedRun({ stage: 5, tier: 1, moons: ['full_moon', 'eclipse'] })
    const session_id = await startSession()

    await recordRound(session_id, false)

    expect(await sessionRow(session_id)).toMatchObject({ round_stage: 5, round_cleared: 0 })
    expect(await runRow()).toMatchObject({ stage: 1, tier: 0, moons: [] })
  })

  test('a second round for the same session changes no row and is still logged', async () => {
    const session_id = await startSession()
    await recordRound(session_id, true)
    const session = await sessionRow(session_id)
    const run = await runRow()
    at(LATER)

    const touched = await touchedBy(() => recordRound(session_id, false))

    expect(touched).toEqual([])
    expect(await sessionRow(session_id)).toEqual(session)
    expect(await runRow()).toEqual(run)
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)
  })

  test('a session this device does not have changes no row, starts no run and is still logged', async () => {
    const touched = await touchedBy(() => recordRound('missing', true))

    expect(touched).toEqual([])
    expect(await rowsOf('study_sessions')).toEqual([])
    expect(await runRow()).toBeUndefined()
    expect(await unsentIds(db, MEMBER)).toHaveLength(1)
  })
})

describe('replaying the log', () => {
  test('a start, two rounds and a close land the same rows on this device or an empty one', async () => {
    const first = await startSession()
    await recordRound(first, true)
    await writes.closeSession(MEMBER, { session_id: first })
    const second = await startSession()
    await recordRound(second, true)
    const entries = await readUnsent(db, MEMBER)
    const sessions = await rowsOf('study_sessions')
    const runs = await rowsOf('runs')

    await replayEntries(db, entries)
    const replayed = [await rowsOf('study_sessions'), await rowsOf('runs')]
    await db.exec('delete from study_sessions')
    await db.exec('delete from runs')
    await replayEntries(db, entries)

    expect(replayed).toEqual([sessions, runs])
    expect(await rowsOf('study_sessions')).toEqual(sessions)
    expect(await rowsOf('runs')).toEqual(runs)
    expect(runs).toEqual([expect.objectContaining({ stage: 3, tier: 0 })])
  })
})
