import { DatabaseNewerThanAppError } from './errors'
import type { Database, Executor, Upgrade } from './types'

type VersionRow = { user_version: number }

function isOutOfOrder(upgrade: Upgrade, index: number, upgrades: Upgrade[]) {
  const previous = upgrades[index - 1]?.version ?? 0

  return !Number.isInteger(upgrade.version) || upgrade.version <= previous
}

function assertOrdered(upgrades: Upgrade[]) {
  const misplaced = upgrades.find(isOutOfOrder)

  if (!misplaced) return

  throw new Error(
    `Upgrade version ${misplaced.version} must be a whole number above the one before it`
  )
}

async function storedVersion(db: Database) {
  const [row] = await db.query<VersionRow>('PRAGMA user_version')

  return row?.user_version ?? 0
}

function applyAll(pending: Upgrade[], latest: number) {
  return async (tx: Executor) => {
    for (const upgrade of pending) await upgrade.up(tx)

    await tx.exec(`PRAGMA user_version = ${latest}`)
  }
}

export async function upgradeDatabase(db: Database, upgrades: Upgrade[]) {
  assertOrdered(upgrades)

  const stored = await storedVersion(db)
  const latest = upgrades.at(-1)?.version ?? 0

  if (stored > latest) throw new DatabaseNewerThanAppError(stored, latest)

  const pending = upgrades.filter((upgrade) => upgrade.version > stored)

  if (pending.length === 0) return

  const apply = applyAll(pending, latest)

  return db.transaction(apply)
}
