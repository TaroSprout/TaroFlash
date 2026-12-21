import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'

import { deviceTables } from '@/data/device-tables'
import { openDeviceEngine, replayEntries } from '@tests/helpers/device-engine.js'
import { firstRow } from '@tests/helpers/query-rows.js'
import { unsentEntries, unsentIds } from '@tests/helpers/unsent-changes.js'
import { watchTouched } from '@tests/helpers/watch-probes.js'

const MEMBER = 'member-a'
const OTHER = 'member-b'
const STARTED = '2026-12-20T10:00:00.000Z'
const RECORDED = '2026-12-20T10:05:00.000Z'
const CLOSED = '2026-12-20T10:10:00.000Z'
const LATER = '2026-12-20T11:00:00.000Z'
const CHOSEN = '2026-12-20T10:07:00.000Z'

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

function chooseMoon(session_id, moon = 'full_moon', member_id = MEMBER) {
  return writes.chooseMoon(member_id, { session_id, moon })
}

async function bossCleared(member_id = MEMBER) {
  await seedRun({ stage: 3, tier: 0 }, member_id)
  const session_id = await startSession(member_id)
  await recordRound(session_id, true, member_id)
  return session_id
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
    const entries = await unsentEntries(db, MEMBER)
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
      round_session_id: session_id,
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

describe('choosing a moon', () => {
  test('a cleared boss round stamps the moon on the session and adds it to the run', async () => {
    const session_id = await bossCleared()
    at(CHOSEN)

    const touched = await touchedBy(() => chooseMoon(session_id))

    expect(touched).toEqual(['runs', 'study_sessions'])
    expect(await sessionRow(session_id)).toMatchObject({ chosen_moon: 'full_moon' })
    expect(await runRow()).toMatchObject({ stage: 4, moons: ['full_moon'], updated_at: CHOSEN })
    const entries = await unsentEntries(db, MEMBER)
    expect(entries.at(-1)).toMatchObject({
      write_name: 'choose_moon',
      format: 1,
      args: { session_id, moon: 'full_moon', chosen_at: CHOSEN }
    })
  })

  test('a second choice for the same session changes no row and is still logged', async () => {
    const session_id = await bossCleared()
    await chooseMoon(session_id)
    const session = await sessionRow(session_id)
    const run = await runRow()
    at(LATER)

    const touched = await touchedBy(() => chooseMoon(session_id, 'eclipse'))

    expect(touched).toEqual([])
    expect(await sessionRow(session_id)).toEqual(session)
    expect(await runRow()).toEqual(run)
    expect(await unsentIds(db, MEMBER)).toHaveLength(4)
  })

  test('a cleared round off the boss stage changes no row and is still logged', async () => {
    const session_id = await startSession()
    await recordRound(session_id, true)

    const touched = await touchedBy(() => chooseMoon(session_id))

    expect(touched).toEqual([])
    expect(await sessionRow(session_id)).toMatchObject({ chosen_moon: null })
    expect(await runRow()).toMatchObject({ moons: [] })
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)
  })

  test('a failed boss round changes no row and is still logged', async () => {
    await seedRun({ stage: 3, tier: 0 })
    const session_id = await startSession()
    await recordRound(session_id, false)

    const touched = await touchedBy(() => chooseMoon(session_id))

    expect(touched).toEqual([])
    expect(await sessionRow(session_id)).toMatchObject({ chosen_moon: null })
    expect(await runRow()).toMatchObject({ moons: [] })
    expect(await unsentIds(db, MEMBER)).toHaveLength(3)
  })

  test('a boss round the run has climbed past changes no row and is still logged', async () => {
    const session_id = await bossCleared()
    const next = await startSession()
    await recordRound(next, true)

    const touched = await touchedBy(() => chooseMoon(session_id))

    expect(touched).toEqual([])
    expect(await sessionRow(session_id)).toMatchObject({ chosen_moon: null })
    expect(await runRow()).toMatchObject({ stage: 5, moons: [] })
    expect(await unsentIds(db, MEMBER)).toHaveLength(5)
  })

  test('an old boss round after a fail and a re-climb changes no row, while the new boss round applies', async () => {
    const old_boss = await bossCleared()
    await recordRound(await startSession(), false)
    await recordRound(await startSession(), true)
    await recordRound(await startSession(), true)
    const new_boss = await startSession()
    await recordRound(new_boss, true)

    const touched = await touchedBy(() => chooseMoon(old_boss))

    expect(touched).toEqual([])
    expect(await sessionRow(old_boss)).toMatchObject({ chosen_moon: null })
    expect(await runRow()).toMatchObject({ stage: 4, moons: [] })

    await chooseMoon(new_boss)

    expect(await sessionRow(new_boss)).toMatchObject({ chosen_moon: 'full_moon' })
    expect(await runRow()).toMatchObject({ stage: 4, moons: ['full_moon'] })
    expect(await unsentIds(db, MEMBER)).toHaveLength(12)
  })

  test('another member session changes no row and is still logged', async () => {
    const theirs = await bossCleared(OTHER)
    const sessions = await rowsOf('study_sessions')
    const runs = await rowsOf('runs')

    const touched = await touchedBy(() => chooseMoon(theirs))

    expect(touched).toEqual([])
    expect(await rowsOf('study_sessions')).toEqual(sessions)
    expect(await rowsOf('runs')).toEqual(runs)
    expect(await unsentIds(db, MEMBER)).toHaveLength(1)
  })

  test('a session this device does not have changes no row and is still logged', async () => {
    const touched = await touchedBy(() => chooseMoon('missing'))

    expect(touched).toEqual([])
    expect(await rowsOf('study_sessions')).toEqual([])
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
    const entries = await unsentEntries(db, MEMBER)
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

  test('a boss clear and a moon choice land the same rows on this device or an empty one', async () => {
    const session_id = await bossCleared()
    await chooseMoon(session_id)
    const entries = await unsentEntries(db, MEMBER)
    const sessions = await rowsOf('study_sessions')
    const runs = await rowsOf('runs')

    await replayEntries(db, entries)
    const replayed = [await rowsOf('study_sessions'), await rowsOf('runs')]
    await db.exec('delete from study_sessions')
    await db.exec('update runs set stage = 3, tier = 0, moons = ?', ['[]'])
    await replayEntries(db, entries)

    expect(replayed).toEqual([sessions, runs])
    expect(await rowsOf('study_sessions')).toEqual(sessions)
    expect(await runRow()).toMatchObject({ stage: 4, tier: 1, moons: ['full_moon'] })
  })
})
