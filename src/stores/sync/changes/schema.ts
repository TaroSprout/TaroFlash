import type { Executor, Upgrade } from '@/platform/database'

async function createUnsentChanges(tx: Executor) {
  await tx.exec(`
    create table unsent_changes (
      position   integer primary key autoincrement,
      change_id  text    not null unique,
      member_id  text    not null,
      write_name text    not null,
      format     integer not null,
      args       text    not null
    )
  `)

  await tx.exec('create index unsent_changes_member on unsent_changes (member_id, position)')
}

export const changeUpgrades: Upgrade[] = [{ version: 1, up: createUnsentChanges }]
