import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { diffBaseline, readBaseline, writeBaseline } from './baseline.ts'
import { readLintAllowlists } from './lint-baseline.ts'
import type { GuardCheck, Violation } from './types.ts'

const CHECKS_DIR = resolve(import.meta.dirname, 'checks')

async function loadChecks(): Promise<GuardCheck[]> {
  const files = readdirSync(CHECKS_DIR)
    .filter((name) => name.endsWith('.ts'))
    .sort()
  const modules = await Promise.all(
    files.map((name) => import(pathToFileURL(resolve(CHECKS_DIR, name)).href))
  )
  return modules.map((module) => module.default as GuardCheck)
}

function out(line: string): void {
  process.stdout.write(`${line}\n`)
}

function err(line: string): void {
  process.stderr.write(`${line}\n`)
}

function reportOver(id: string, file: string, allowed: number, found: Violation[]): void {
  err(`\n[${id}] ${file}: ${found.length} found, ${allowed} allowed`)
  for (const violation of found) err(`  ${violation.file}:${violation.line}  ${violation.message}`)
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

async function main(): Promise<void> {
  const args = process.argv.slice(2)
  const update = args.includes('--update-baseline')
  const only = selectedIds(args)
  const checks = (await loadChecks()).filter((check) => !only || only.has(check.id))
  let failed = false
  const tallies: Tally[] = []

  for (const check of checks) {
    if (update && check.update) {
      await runUpdate(check)
      continue
    }

    const violations = await check.run()

    if (update) {
      writeBaseline(check.id, violations)
      out(`${check.id}: baseline written (${violations.length} violations)`)
      continue
    }

    tallies.push(tallyOf(check.id, violations))
    const { over, stale } = diffBaseline(readBaseline(check.id), violations)

    for (const { file, allowed, found } of over) {
      failed = true
      reportOver(check.id, file, allowed, found)
    }

    for (const { file, allowed, actual } of stale) {
      failed = true
      err(
        `\n[${check.id}] ${file}: baseline allows ${allowed} but only ${actual} remain. Run node scripts/guards/run.ts ${check.id} --update-baseline to lock in the drop.`
      )
    }
  }

  reportSummary(only ? tallies : [...tallies, ...lintTallies()])

  if (failed) {
    err(`\nGuards failed. ${checks.length} checks ran.`)
    process.exit(1)
  }

  out(`Guards passed. ${checks.length} checks ran.`)
}

await main()
