import type { GuardCheck, Violation } from './types.ts'

type Group = { message: string; lines: number[] }

function out(line: string): void {
  process.stdout.write(`${line}\n`)
}

function err(line: string): void {
  process.stderr.write(`${line}\n`)
}

function escapeData(text: string): string {
  return text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')
}

function escapeProperty(text: string): string {
  return escapeData(text).replace(/:/g, '%3A').replace(/,/g, '%2C')
}

function annotate(id: string, file: string, line: number, message: string): void {
  if (process.env.GITHUB_ACTIONS !== 'true') return

  const properties = `file=${escapeProperty(file)},line=${line},title=${escapeProperty(id)}`
  out(`::error ${properties}::${escapeData(message)}`)
}

function groupByMessage(found: Violation[]): Group[] {
  const groups = new Map<string, number[]>()
  for (const { message, line } of found) groups.set(message, [...(groups.get(message) ?? []), line])
  return [...groups].map(([message, lines]) => ({ message, lines: lines.sort((a, b) => a - b) }))
}

function linesLabel(lines: number[]): string {
  if (lines.length === 1) return String(lines[0])

  const unique = [...new Set(lines)]
  const first = unique[0]
  const last = unique.at(-1)!
  const contiguous = unique.length === lines.length && last - first + 1 === lines.length
  const where = contiguous ? `${first}-${last}` : unique.join(',')
  return `${where} (${lines.length} times)`
}

function baselineNote(id: string, allowed: number): string | null {
  if (allowed === 0) return null
  return `Grandfathered at ${allowed} in scripts/guards/baselines/${id}.json; any net add fails, so bring it back to ${allowed} or fewer by fixing violations, never by growing the baseline.`
}

export function reportOver(
  check: GuardCheck,
  file: string,
  allowed: number,
  found: Violation[]
): void {
  err(`\n[${check.id}] ${file}: ${found.length} found, ${allowed} allowed`)
  const note = baselineNote(check.id, allowed)
  if (note) err(`  ${note}`)
  err(`  why: ${check.why}`)
  err(`  fix: ${check.fix}`)

  for (const { message, lines } of groupByMessage(found)) {
    err(`  ${file}:${linesLabel(lines)}  ${message}`)
    annotate(check.id, file, lines[0], `${message}\n\nWhy: ${check.why}\nFix: ${check.fix}`)
  }
}

export function reportStale(id: string, file: string, allowed: number, actual: number): void {
  const message = `baseline allows ${allowed} but only ${actual} remain. Run node scripts/guards/run.ts ${id} --update-baseline to lock in the drop.`
  err(`\n[${id}] ${file}: ${message}`)
  annotate(id, file, 1, message)
}
