import { dirname, posix } from 'node:path'
import { lineOf, readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const ENGINE_DIR = 'shared/rewards'
const BARREL = '@shared/rewards'
const SOURCE = /\.(ts|mts|cts|js|mjs|cjs|vue)$/
const SPECIFIER =
  /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bmock\(\s*|\brequire\(\s*)['"]([^'"\n]+)['"]/g

function isInsideEngine(file: string): boolean {
  return file.startsWith(`${ENGINE_DIR}/`)
}

function reachesInternals(file: string, specifier: string): boolean {
  if (specifier.startsWith(`${BARREL}/`)) return true
  if (!specifier.startsWith('.')) return false
  const target = posix.normalize(posix.join(dirname(file), specifier))
  return target === ENGINE_DIR || isInsideEngine(target)
}

function violationsIn(file: string): Violation[] {
  const text = readRepoFile(file)
  return [...text.matchAll(SPECIFIER)]
    .filter(([, specifier]) => reachesInternals(file, specifier))
    .map((match) => ({
      file,
      line: lineOf(text, match.index),
      message: `Imports '${match[1]}' from inside the reward engine. Import from '${BARREL}' only.`
    }))
}

const check: GuardCheck = {
  id: 'reward-engine-barrel-only',
  description: `Code outside ${ENGINE_DIR}/ imports the reward engine only through '${BARREL}'.`,
  why: 'Consumers supply data and read results through the engine barrel, so validation and planning stay inside the engine instead of being rebuilt around its internals.',
  fix: `Import from '${BARREL}'; if the barrel lacks what you need, add an engine function that does the work and export it from the barrel, never re-export an internal so the logic can be rebuilt outside.`,
  run(): Violation[] {
    return trackedFiles()
      .filter((file) => SOURCE.test(file) && !isInsideEngine(file))
      .flatMap(violationsIn)
  }
}

export default check
