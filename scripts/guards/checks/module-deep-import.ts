import { lineOf, readRepoFile, trackedFiles } from '../files.ts'
import {
  ENTRY,
  SOURCE,
  isEntryPath,
  moduleContaining,
  moduleRoots,
  ownerOf,
  resolveSpecifier
} from '../modules.ts'
import type { GuardCheck, Violation } from '../types.ts'

const SPECIFIER =
  /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\b(?:mock|doMock|unmock|importActual|importMock|require)\(\s*)['"]([^'"\n]+)['"]/g

function reachedInternal(file: string, specifier: string, roots: string[]): string | null {
  const target = resolveSpecifier(specifier, file)
  if (target === null) return null
  const root = moduleContaining(target, roots)
  if (root === null || root === ownerOf(file, roots) || isEntryPath(target, root)) return null
  return root
}

function violationsIn(file: string, roots: string[]): Violation[] {
  const text = readRepoFile(file)
  return [...text.matchAll(SPECIFIER)].flatMap((match) => {
    const root = reachedInternal(file, match[1], roots)
    if (root === null) return []
    return [
      {
        file,
        line: lineOf(text, match.index),
        message: `'${match[1]}' reaches inside ${root}. Import ${root}/${ENTRY} only.`
      }
    ]
  })
}

const check: GuardCheck = {
  id: 'module-deep-import',
  description: `Code outside a module, other than its own tests, imports only the module's ${ENTRY}.`,
  why: 'Consumers reach a module only through its declared public surface, so no one can pull out its internals and rebuild its logic elsewhere.',
  fix: `Import from the module's ${ENTRY}; if it lacks what you need, add a function inside the module that does the work and export that, never re-export an internal so its logic can be rebuilt outside.`,
  run(): Violation[] {
    const files = trackedFiles()
    const roots = moduleRoots(files)
    return files.filter((file) => SOURCE.test(file)).flatMap((file) => violationsIn(file, roots))
  }
}

export default check
