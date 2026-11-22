import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { REPO_ROOT } from '../files.ts'
import { readLintAllowlists, writeLintAllowlist } from '../lint-baseline.ts'
import type { GuardCheck, Violation } from '../types.ts'

type Diagnostic = {
  code?: string
  filename?: string
  labels?: { span?: { line?: number } }[]
}

const VP = resolve(REPO_ROOT, 'node_modules/.bin/vp')

function ruleOf(code: string): string {
  const match = /^([\w-]+)\(([\w-]+)\)$/.exec(code)
  if (!match) return code
  const [, plugin, rule] = match
  return plugin === 'eslint' ? rule : `${plugin}/${rule}`
}

function fullLint(): Diagnostic[] {
  const env = { ...process.env, GUARDS_FULL_LINT: '1' }
  let output: string
  try {
    output = execFileSync(VP, ['lint', '--format', 'json'], {
      cwd: REPO_ROOT,
      env,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024
    })
  } catch (error) {
    output = (error as { stdout?: string }).stdout ?? ''
  }
  return (JSON.parse(output) as { diagnostics: Diagnostic[] }).diagnostics
}

function countsByRule(
  diagnostics: Diagnostic[],
  rules: Set<string>
): Map<string, Map<string, number>> {
  const byRule = new Map<string, Map<string, number>>()
  for (const { code, filename } of diagnostics) {
    if (!code || !filename) continue
    const rule = ruleOf(code)
    if (!rules.has(rule)) continue
    const files = byRule.get(rule) ?? new Map<string, number>()
    files.set(filename, (files.get(filename) ?? 0) + 1)
    byRule.set(rule, files)
  }
  return byRule
}

function compare(
  rule: string,
  fileName: string,
  allowed: Record<string, number>,
  actual: Map<string, number>
): Violation[] {
  const path = `scripts/guards/baselines/lint/${fileName}`
  return Object.entries(allowed).flatMap(([file, count]) => {
    const found = actual.get(file) ?? 0
    if (found > count) {
      return [{ file, line: 1, message: `${rule}: ${found} found, ${count} allowed in ${path}` }]
    }
    if (found < count) {
      return [
        {
          file,
          line: 1,
          message: `${rule}: allowlist says ${count} but only ${found} remain. Run node scripts/guards/run.ts lint-allowlist-counts --update-baseline to lock in the drop.`
        }
      ]
    }
    return []
  })
}

const check: GuardCheck = {
  id: 'lint-allowlist-counts',
  description:
    'Each lint allowlist entry holds exactly the number of violations its file still has.',
  why: 'A lint allowlist records the exact debt per file, so a new violation cannot hide in slack a fixed one left behind.',
  fix: "Over the count: refactor the new lint violations away as the rule's own message directs, never grow the allowlist. Under the count: run node scripts/guards/run.ts lint-allowlist-counts --update-baseline to lock in the drop.",
  run: () => {
    const allowlists = readLintAllowlists()
    const actual = countsByRule(fullLint(), new Set(allowlists.map(({ rule }) => rule)))
    return allowlists.flatMap(({ rule, fileName, counts }) =>
      compare(rule, fileName, counts, actual.get(rule) ?? new Map())
    )
  },
  update: () => {
    const allowlists = readLintAllowlists()
    const actual = countsByRule(fullLint(), new Set(allowlists.map(({ rule }) => rule)))
    return allowlists.map(({ rule, fileName }) => {
      writeLintAllowlist(fileName, Object.fromEntries(actual.get(rule) ?? new Map()))
      return `scripts/guards/baselines/lint/${fileName}`
    })
  }
}

export default check
