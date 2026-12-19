import { upgradeDatabase } from '@/platform/database/upgrade'
import { changeUpgrades, createDeviceEngine, createWriteRegistry } from '@/sync'
import { deviceWrites } from '@/data/device-writes'
import { openNodeDatabase } from './node-database.js'

export async function openDeviceEngine(path) {
  const db = openNodeDatabase(path)
  await upgradeDatabase(db, changeUpgrades)
  return { db, engine: createDeviceEngine(db, deviceWrites) }
}

export async function loggedEntry(engine, member_id, change_id) {
  const entries = await engine.sync.readUnsent(member_id)
  return entries.find((entry) => entry.change_id === change_id)
}

export async function replayEntries(db, entries) {
  const registry = createWriteRegistry()
  registry.register(Object.values(deviceWrites))

  for (const entry of entries) {
    const { write } = registry.find(entry.write_name, entry.format)
    await db.transaction((tx) => write.apply(tx, entry.args, entry.member_id))
  }
}
