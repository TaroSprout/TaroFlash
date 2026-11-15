import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const LINT_BASELINE_DIR = resolve(import.meta.dirname, 'baselines/lint')

export type LintAllowlist = { rule: string; fileName: string; counts: Record<string, number> }

export function ruleName(fileName: string): string {
  return fileName.replace(/\.json$/, '').replace('.', '/')
}

function toCounts(parsed: unknown): Record<string, number> {
  if (Array.isArray(parsed)) return Object.fromEntries(parsed.map((file: string) => [file, 1]))
  return parsed as Record<string, number>
}

export function readLintAllowlists(): LintAllowlist[] {
  if (!existsSync(LINT_BASELINE_DIR)) return []
  return readdirSync(LINT_BASELINE_DIR)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((fileName) => ({
      rule: ruleName(fileName),
      fileName,
      counts: toCounts(JSON.parse(readFileSync(resolve(LINT_BASELINE_DIR, fileName), 'utf8')))
    }))
}

export function writeLintAllowlist(fileName: string, counts: Record<string, number>): void {
  const sorted = Object.fromEntries(
    Object.entries(counts)
      .filter(([, count]) => count > 0)
      .sort(([a], [b]) => a.localeCompare(b))
  )
  writeFileSync(resolve(LINT_BASELINE_DIR, fileName), `${JSON.stringify(sorted, null, 2)}\n`)
}

export function lintBaselineOverrides(): { files: string[]; rules: Record<string, 'off'> }[] {
  if (process.env.GUARDS_FULL_LINT === '1') return []
  return readLintAllowlists()
    .map(({ rule, counts }) => ({ files: Object.keys(counts), rules: { [rule]: 'off' as const } }))
    .filter(({ files }) => files.length > 0)
}
