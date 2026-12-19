import { describe, test, expect, vi } from 'vite-plus/test'
import { DatabaseBusyError, DatabaseNewerThanAppError } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { bootDeviceDatabase, changeUpgrades, defineWrite, newChangeId } from '@/sync'
import { readPragma } from '@tests/helpers/pragma.js'
import { openNodeDatabase } from '@tests/helpers/node-database.js'

async function openUpgraded(_name, upgrades) {
  const db = openNodeDatabase()
  await upgradeDatabase(db, upgrades)
  return db
}

describe('bootDeviceDatabase', () => {
  test('opens the device database with the unsent-log upgrades', async () => {
    const open = vi.fn(openUpgraded)

    const outcome = await bootDeviceDatabase([], open)

    expect(open).toHaveBeenCalledWith('device', changeUpgrades)
    expect(outcome.status).toBe('ready')
    await outcome.db.close()
  })

  test('builds the changes on the opened database', async () => {
    const outcome = await bootDeviceDatabase([], openUpgraded)

    expect(await outcome.changes.readUnsent('member-a')).toEqual([])
    await outcome.db.close()
  })

  test('the changes accept a write it was booted with', async () => {
    const addNote = defineWrite('add_note', 1, async () => [])
    const outcome = await bootDeviceDatabase([addNote], openUpgraded)
    const change = { change_id: newChangeId(), member_id: 'member-a', args: {} }

    const result = await outcome.changes.run(addNote, change)

    expect(result.logged).toBe(true)
    await outcome.db.close()
  })

  test('a fresh database ends at the latest version with the unsent log', async () => {
    const { db } = await bootDeviceDatabase([], openUpgraded)
    const tables = await db.query("select name from sqlite_master where type = 'table'")

    expect(await readPragma(db, 'user_version')).toBe(changeUpgrades.length)
    expect(tables.map((row) => row.name)).toContain('unsent_changes')
    await db.close()
  })

  test('another tab holding the database reports busy', async () => {
    const error = new DatabaseBusyError('locked')

    const outcome = await bootDeviceDatabase([], () => Promise.reject(error))

    expect(outcome).toEqual({ status: 'busy', error })
  })

  test('a database from a newer app reports newer', async () => {
    const error = new DatabaseNewerThanAppError(2, 1)

    const outcome = await bootDeviceDatabase([], () => Promise.reject(error))

    expect(outcome).toEqual({ status: 'newer', error })
  })

  test('any other error reports failed', async () => {
    const error = new Error('boom')

    const outcome = await bootDeviceDatabase([], () => Promise.reject(error))

    expect(outcome).toEqual({ status: 'failed', error })
  })
})
