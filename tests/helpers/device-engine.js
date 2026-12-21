import { deviceDatabasePlugin } from '@/composables/device-database'
import { typedQueries } from '@/platform/database'
import { upgradeDatabase } from '@/platform/database/upgrade'
import { openDevice } from '@/sync'
import { createDeviceEngine } from '@/sync/engine'
import { createWriteRegistry } from '@/sync/registry'
import { changeUpgrades } from '@/sync/upgrades'
import { deviceTables } from '@/data/device-tables'
import { deviceWrites } from '@/data/device-writes'
import { idleSync } from './fake-sync.js'
import { openNodeDatabase } from './node-database.js'
import { unsentEntries } from './unsent-changes.js'

export async function openDeviceEngine(path) {
  const db = openNodeDatabase(path)
  await upgradeDatabase(db, changeUpgrades())
  const engine = await createDeviceEngine(db, { writes: deviceWrites, tables: deviceTables })
  return { db, engine }
}

export function nodeOpener(path) {
  return async (_name, upgrades) => {
    const db = openNodeDatabase(path)
    await upgradeDatabase(db, upgrades)
    return db
  }
}

export async function openTestDevice({ sync = idleSync(), path } = {}) {
  const open = nodeOpener(path)
  let db
  const handle = openDevice(
    { writes: deviceWrites, tables: deviceTables, sync: () => sync },
    async (name, upgrades) => (db = await open(name, upgrades))
  )
  await handle.status.settled
  return { db, handle }
}

export function devicePlugin(open) {
  return deviceDatabasePlugin({ writes: deviceWrites, tables: deviceTables, sync: idleSync, open })
}

export async function loggedEntry({ db }, member_id) {
  const entries = await unsentEntries(db, member_id)
  return entries.at(-1)
}

export async function loggedArgs(device, member_id) {
  const entry = await loggedEntry(device, member_id)
  return entry.args
}

export async function createdId(device, member_id) {
  const args = await loggedArgs(device, member_id)
  return args.id
}

export function placeCard(engine, member_id, deck_id, place = {}) {
  return engine.writes.createCard(member_id, { deck_id, after: null, before: null, ...place })
}

export async function seedDeck(device, member_id, fields = {}) {
  await device.engine.writes.createDeck(member_id, fields)
  return createdId(device, member_id)
}

export async function seedCard(device, member_id, deck_id, place = {}) {
  await placeCard(device.engine, member_id, deck_id, place)
  return createdId(device, member_id)
}

export async function replayEntries(db, entries) {
  const registry = createWriteRegistry()
  registry.register(Object.values(deviceWrites))

  for (const entry of entries) {
    const { write } = registry.find(entry.write_name, entry.format)
    await db.transaction((tx) => write.apply(typedQueries(tx), entry.args, entry.member_id))
  }
}
