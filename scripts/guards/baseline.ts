import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { Violation } from './types.ts'

export type Baseline = Record<string, number>

const BASELINE_DIR = resolve(import.meta.dirname, 'baselines')

function baselinePath(id: string): string {
  return resolve(BASELINE_DIR, `${id}.json`)
}

export function readBaseline(id: string): Baseline {
  const path = baselinePath(id)
  if (!existsSync(path)) return {}
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function countByFile(violations: Violation[]): Baseline {
  const counts: Baseline = {}
  for (const { file } of violations) counts[file] = (counts[file] ?? 0) + 1
  return counts
}

export function writeBaseline(id: string, violations: Violation[]): void {
  const counts = countByFile(violations)
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)))
  const path = baselinePath(id)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(sorted, null, 2)}\n`)
}

export type BaselineDiff = {
  over: { file: string; allowed: number; found: Violation[] }[]
  stale: { file: string; allowed: number; actual: number }[]
}

export function diffBaseline(baseline: Baseline, violations: Violation[]): BaselineDiff {
  const counts = countByFile(violations)
  const over = Object.entries(counts)
    .filter(([file, actual]) => actual > (baseline[file] ?? 0))
    .map(([file]) => ({
      file,
      allowed: baseline[file] ?? 0,
      found: violations.filter((violation) => violation.file === file)
    }))
  const stale = Object.entries(baseline)
    .filter(([file, allowed]) => (counts[file] ?? 0) < allowed)
    .map(([file, allowed]) => ({ file, allowed, actual: counts[file] ?? 0 }))
  return { over, stale }
}
