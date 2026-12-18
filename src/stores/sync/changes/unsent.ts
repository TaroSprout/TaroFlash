import type { Database } from '@/platform/database'

export type UnsentChange = {
  change_id: string
  member_id: string
  write_name: string
  format: number
  args: unknown
}

type UnsentRow = {
  change_id: string
  member_id: string
  write_name: string
  format: number
  args: string
}

function toUnsentChange(row: UnsentRow): UnsentChange {
  return { ...row, args: JSON.parse(row.args) }
}

export async function readUnsent(db: Database, member_id: string): Promise<UnsentChange[]> {
  const rows = await db.query<UnsentRow>(
    'select change_id, member_id, write_name, format, args from unsent_changes where member_id = ? order by position',
    [member_id]
  )

  return rows.map(toUnsentChange)
}

export async function removeSent(db: Database, change_ids: readonly string[]): Promise<void> {
  if (change_ids.length === 0) return

  const placeholders = change_ids.map(() => '?').join(', ')

  await db.exec(`delete from unsent_changes where change_id in (${placeholders})`, [...change_ids])
}
