import type { Upgrade } from './types'

export type UpgradeJournal = { entries: readonly { tag: string }[] }

const BREAKPOINT = '--> statement-breakpoint'

function splitStatements(sql: string) {
  return sql
    .split(BREAKPOINT)
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0)
}

function fileFor(tag: string, files: Record<string, string>) {
  const match = Object.entries(files).find(([path]) => path.endsWith(`/${tag}.sql`))

  if (!match) throw new Error(`Upgrade "${tag}" is in the journal but has no .sql file`)

  return match[1]
}

export function upgradesFromFiles(
  journal: UpgradeJournal,
  files: Record<string, string>
): Upgrade[] {
  return journal.entries.map((entry, index) => {
    const sql = fileFor(entry.tag, files)

    return { version: index + 1, statements: splitStatements(sql) }
  })
}
