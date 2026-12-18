import {
  DanglingForeignKeyError,
  DatabaseNewerThanAppError,
  type ForeignKeyViolation
} from './errors'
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
  const statements = pending.flatMap((upgrade) => upgrade.statements)

  return async (tx: Executor) => {
    for (const statement of statements) await tx.exec(statement)

    const dangling = await tx.query<ForeignKeyViolation>('PRAGMA foreign_key_check')

    if (dangling.length > 0) throw new DanglingForeignKeyError(latest, dangling)

    await tx.exec(`PRAGMA user_version = ${latest}`)
  }
}

async function applyPending(db: Database, upgrades: Upgrade[]) {
  const stored = await storedVersion(db)
  const latest = upgrades.at(-1)?.version ?? 0

  if (stored > latest) throw new DatabaseNewerThanAppError(stored, latest)

  const pending = upgrades.filter((upgrade) => upgrade.version > stored)

  if (pending.length === 0) return

  const apply = applyAll(pending, latest)

  return db.transaction(apply)
}

export async function upgradeDatabase(db: Database, upgrades: Upgrade[]) {
  assertOrdered(upgrades)

  await db.exec('PRAGMA foreign_keys = OFF')

  try {
    await applyPending(db, upgrades)
  } finally {
    await db.exec('PRAGMA foreign_keys = ON')
  }
}
