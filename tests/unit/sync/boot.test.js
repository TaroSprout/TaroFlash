import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { DatabaseBusyError, DatabaseNewerThanAppError } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { bootDeviceDatabase, NO_TABLE_CHANGES } from '@/sync'
import { readUnsent } from '@/sync/unsent'
import { changeUpgrades } from '@/sync/upgrades'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'
import { passThroughWrite } from '@tests/helpers/pass-through-write.js'

let opened

async function openUpgraded(_name, upgrades) {
  const db = openNodeDatabase()
  await upgradeDatabase(db, upgrades)
  opened = db
  return db
}

afterEach(async () => {
  await opened?.close()
  opened = undefined
})

describe('bootDeviceDatabase', () => {
  test('opens the device database with the unsent-log upgrades', async () => {
    const open = vi.fn(openUpgraded)

    const outcome = await bootDeviceDatabase({ writes: {}, tables: [] }, open)

    expect(open).toHaveBeenCalledWith('device', changeUpgrades())
    expect(outcome.status).toBe('ready')
  })

  test('a ready outcome carries the engine and never the raw database', async () => {
    const outcome = await bootDeviceDatabase({ writes: {}, tables: [] }, openUpgraded)

    expect(Object.keys(outcome).sort()).toEqual(['engine', 'status'])
    expect(Object.keys(outcome.engine).sort()).toEqual(['reads', 'startSync', 'writes'])
    expect(await readUnsent(opened, 'member-a')).toEqual([])
  })

  test('the engine has a write call for each write it was booted with', async () => {
    const addNote = passThroughWrite('add_note', 1, async () => NO_TABLE_CHANGES)
    const outcome = await bootDeviceDatabase({ writes: { addNote }, tables: [] }, openUpgraded)

    const result = await outcome.engine.writes.addNote('member-a', {})

    expect(result.logged).toBe(true)
  })

  test('a fresh database ends at the latest version with the unsent log', async () => {
    await bootDeviceDatabase({ writes: {}, tables: [] }, openUpgraded)
    const tables = await opened.query("select name from sqlite_master where type = 'table'")

    expect(await readPragma(opened, 'user_version')).toBe(changeUpgrades().length)
    expect(tables.map((row) => row.name)).toContain('unsent_changes')
  })

  test('another tab holding the database reports busy', async () => {
    const error = new DatabaseBusyError('locked')

    const outcome = await bootDeviceDatabase({ writes: {}, tables: [] }, () =>
      Promise.reject(error)
    )

    expect(outcome).toEqual({ status: 'busy', error })
  })

  test('a database from a newer app reports newer', async () => {
    const error = new DatabaseNewerThanAppError(2, 1)

    const outcome = await bootDeviceDatabase({ writes: {}, tables: [] }, () =>
      Promise.reject(error)
    )

    expect(outcome).toEqual({ status: 'newer', error })
  })

  test('any other error reports failed', async () => {
    const error = new Error('boom')

    const outcome = await bootDeviceDatabase({ writes: {}, tables: [] }, () =>
      Promise.reject(error)
    )

    expect(outcome).toEqual({ status: 'failed', error })
  })
})
