import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { diffBaseline, readBaseline, writeBaseline } from './baseline.ts'
import { readLintAllowlists } from './lint-baseline.ts'
import {
  type BaselineSnapshot,
  grownSince,
  restoreBaselines,
  snapshotBaselines
} from './ratchet.ts'
import { reportOver, reportStale } from './report.ts'
import type { GuardCheck, Violation } from './types.ts'

const CHECKS_DIR = resolve(import.meta.dirname, 'checks')

async function loadChecks(): Promise<GuardCheck[]> {
  const files = readdirSync(CHECKS_DIR)
    .filter((name) => name.endsWith('.ts'))
    .sort()
  const modules = await Promise.all(
    files.map((name) => import(pathToFileURL(resolve(CHECKS_DIR, name)).href))
  )
  return modules.map((module, index) => explained(module.default as GuardCheck, files[index]))
}

function explained(check: GuardCheck, name: string): GuardCheck {
  if (check.why?.trim() && check.fix?.trim()) return check
  throw new Error(`${name} must declare a non-empty why and fix`)
}

function out(line: string): void {
  process.stdout.write(`${line}\n`)
}

function err(line: string): void {
  process.stderr.write(`${line}\n`)
}

type Tally = { id: string; violations: number; files: number }

function tallyOf(id: string, violations: Violation[]): Tally {
  return {
    id,
    violations: violations.length,
    files: new Set(violations.map(({ file }) => file)).size
  }
}

function lintTallies(): Tally[] {
  return readLintAllowlists().map(({ rule, counts }) => ({
    id: `lint ${rule}`,
    violations: Object.values(counts).reduce((sum, count) => sum + count, 0),
    files: Object.keys(counts).length
  }))
}

function reportSummary(tallies: Tally[]): void {
  if (tallies.length === 0) return
  const width = Math.max(...tallies.map(({ id }) => id.length))
  out('\nRemaining violations')
  for (const { id, violations, files } of tallies) {
    out(`  ${id.padEnd(width)}  ${String(violations).padStart(5)} in ${files} files`)
  }
}

function selectedIds(args: string[]): Set<string> | null {
  const ids = args.filter((arg) => !arg.startsWith('--'))
  return ids.length ? new Set(ids) : null
}

async function runUpdate(check: GuardCheck): Promise<void> {
  const written = await check.update!()
  for (const line of written) out(`${check.id}: wrote ${line}`)
}

function finishRatchet(snapshot: BaselineSnapshot): void {
  const grown = grownSince(snapshot)

  if (grown.length === 0) return

  restoreBaselines(snapshot)
  err(
    'Ratchet refused: a baseline would grow, so every baseline was restored. Fix the new violations instead:'
  )
  for (const line of grown) err(`  ${line}`)
  process.exit(1)
}

async function runCheck(check: GuardCheck, update: boolean, tallies: Tally[]): Promise<boolean> {
  if (update && check.update) {
    await runUpdate(check)
    return false
  }

  const violations = await check.run()

  if (update) {
    writeBaseline(check.id, violations)
    out(`${check.id}: baseline written (${violations.length} violations)`)
    return false
  }

  tallies.push(tallyOf(check.id, violations))
  const { over, stale } = diffBaseline(readBaseline(check.id), violations)

  for (const { file, allowed, found } of over) reportOver(check, file, allowed, found)
  for (const { file, allowed, actual } of stale) reportStale(check.id, file, allowed, actual)

  return over.length > 0 || stale.length > 0
}

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const ratchet = args.includes('--ratchet')
  const update = ratchet || args.includes('--update-baseline')
  const snapshot = ratchet ? snapshotBaselines() : null
  const only = selectedIds(args)
  const checks = (await loadChecks()).filter((check) => !only || only.has(check.id))
  let failed = false
  const tallies: Tally[] = []

  try {
    for (const check of checks) failed = (await runCheck(check, update, tallies)) || failed
  } catch (error) {
    if (snapshot) restoreBaselines(snapshot)
    throw error
  }

  if (snapshot) finishRatchet(snapshot)

  reportSummary(only ? tallies : [...tallies, ...lintTallies()])

  if (failed) {
    err(`\nGuards failed. ${checks.length} checks ran.`)
    process.exit(1)
  }

  out(`Guards passed. ${checks.length} checks ran.`)
}

await main()
