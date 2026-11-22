import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { growth, toCounts } from './counts.ts'
import { REPO_ROOT } from './files.ts'

export type BaselineSnapshot = Map<string, string>

const BASELINE_DIR = resolve(import.meta.dirname, 'baselines')

function baselineFiles(): string[] {
  return readdirSync(BASELINE_DIR, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.json'))
    .map((name) => resolve(BASELINE_DIR, name))
}

export function snapshotBaselines(): BaselineSnapshot {
  return new Map(baselineFiles().map((path) => [path, readFileSync(path, 'utf8')]))
}

export function grownSince(snapshot: BaselineSnapshot): string[] {
  return baselineFiles().flatMap((path) => {
    const before = snapshot.get(path)
    const base = before === undefined ? {} : toCounts(before)
    const current = toCounts(readFileSync(path, 'utf8'))

    return growth(relative(REPO_ROOT, path), base, current)
  })
}

export function restoreBaselines(snapshot: BaselineSnapshot): void {
  for (const path of baselineFiles()) {
    if (!snapshot.has(path)) rmSync(path)
  }

  for (const [path, text] of snapshot) writeFileSync(path, text)
}
