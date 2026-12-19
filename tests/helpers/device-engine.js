import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createDeviceEngine, createWriteRegistry } from '@/sync'
import { deviceWrites } from '@/data/device-writes'
import { openNodeDatabase } from './node-database.js'

export async function openDeviceEngine(path) {
  const db = openNodeDatabase(path)
  await upgradeDatabase(db, changeUpgrades())
  return { db, engine: createDeviceEngine(db, deviceWrites) }
}

export async function loggedEntry(engine, member_id, change_id) {
  const entries = await engine.sync.readUnsent(member_id)
  return entries.find((entry) => entry.change_id === change_id)
}

export async function loggedArgs(engine, member_id, result) {
  const entry = await loggedEntry(engine, member_id, result.change_id)
  return entry.args
}

export async function createdId(engine, member_id, result) {
  const args = await loggedArgs(engine, member_id, result)
  return args.id
}

export function placeCard(engine, member_id, deck_id, place = {}) {
  return engine.writes.createCard(member_id, { deck_id, after: null, before: null, ...place })
}

export async function seedDeck(engine, member_id, fields = {}) {
  return createdId(engine, member_id, await engine.writes.createDeck(member_id, fields))
}

export async function seedCard(engine, member_id, deck_id, place = {}) {
  return createdId(engine, member_id, await placeCard(engine, member_id, deck_id, place))
}

export async function replayEntries(db, entries) {
  const registry = createWriteRegistry()
  registry.register(Object.values(deviceWrites))

  for (const entry of entries) {
    const { write } = registry.find(entry.write_name, entry.format)
    await db.transaction((tx) => write.apply(tx, entry.args, entry.member_id))
  }
}
