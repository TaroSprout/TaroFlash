import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { REPO_ROOT, lineOf, readRepoFile } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const BARREL = 'shared/rewards/index.ts'
const DECLARATION = 'shared/rewards/public-api.txt'
const LIST_EXPORT = /\bexport\s+(?:type\s+)?\{([^}]*)\}/g
const DESTRUCTURED_EXPORT = /\bexport\s+(?:const|let|var)\s+\{([^}]*)\}/g
const NAMED_EXPORT =
  /\bexport\s+(?:declare\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/g
const DEFAULT_EXPORT = /\bexport\s+default\b/g
const STAR_EXPORT = /\bexport\s+(?:type\s+)?\*/g

type Exported = { name: string; line: number }

function listedName(entry: string): string {
  const parts = entry.replace(/^type\s+/, '').split(/\s+as\s+/)
  return (parts[1] ?? parts[0]).split(':').pop()!.trim()
}

function listExports(text: string, pattern: RegExp): Exported[] {
  return [...text.matchAll(pattern)].flatMap((match) =>
    match[1]
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => ({ name: listedName(entry), line: lineOf(text, match.index) }))
  )
}

function namedExports(text: string, pattern: RegExp, name?: string): Exported[] {
  return [...text.matchAll(pattern)].map((match) => ({
    name: name ?? match[1],
    line: lineOf(text, match.index)
  }))
}

function exportsOf(text: string): Exported[] {
  return [
    ...listExports(text, LIST_EXPORT),
    ...listExports(text, DESTRUCTURED_EXPORT),
    ...namedExports(text, NAMED_EXPORT),
    ...namedExports(text, DEFAULT_EXPORT, 'default')
  ]
}

function declared(): Set<string> {
  if (!existsSync(resolve(REPO_ROOT, DECLARATION))) return new Set()
  return new Set(
    readRepoFile(DECLARATION)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  )
}

function starViolations(text: string): Violation[] {
  return [...text.matchAll(STAR_EXPORT)].map((match) => ({
    file: BARREL,
    line: lineOf(text, match.index),
    message: `A star export hides which names the barrel exposes. Name each export and list it in ${DECLARATION}.`
  }))
}

function addedViolations(exported: Exported[], pinned: Set<string>): Violation[] {
  return exported
    .filter(({ name }) => !pinned.has(name))
    .map(({ name, line }) => ({
      file: BARREL,
      line,
      message: `'${name}' is exported but not listed in ${DECLARATION}.`
    }))
}

function removedViolations(exported: Exported[], pinned: Set<string>): Violation[] {
  const names = new Set(exported.map(({ name }) => name))
  return [...pinned]
    .filter((name) => !names.has(name))
    .map((name) => ({
      file: DECLARATION,
      line: 1,
      message: `'${name}' is listed in ${DECLARATION} but the barrel no longer exports it.`
    }))
}

const check: GuardCheck = {
  id: 'reward-engine-public-surface',
  description: `The reward engine barrel exports exactly the names listed in ${DECLARATION}.`,
  why: 'The engine barrel is all consumers can reach, so every change to it is a deliberate API change reviewed alongside its declaration.',
  fix: `Keep the export inside the engine if consumers do not need it; if they do, add or remove the name in ${DECLARATION} in the same change.`,
  run(): Violation[] {
    if (!existsSync(resolve(REPO_ROOT, BARREL))) return []
    const text = readRepoFile(BARREL)
    const exported = exportsOf(text)
    const pinned = declared()
    return [
      ...starViolations(text),
      ...addedViolations(exported, pinned),
      ...removedViolations(exported, pinned)
    ]
  }
}

export default check
