import { trackedFiles, readRepoFile } from '../files.ts'
import { type Exported, declarationNames, exportsOf, starExportLines } from '../exports.ts'
import { DECLARATION, ENTRY, moduleRoots } from '../modules.ts'
import type { GuardCheck, Violation } from '../types.ts'

function starViolations(entry: string, text: string): Violation[] {
  return starExportLines(text).map((line) => ({
    file: entry,
    line,
    message: `A star export hides which names ${entry} exposes. Name each export and list it in ${DECLARATION}.`
  }))
}

function addedViolations(entry: string, exported: Exported[], pinned: Set<string>): Violation[] {
  return exported
    .filter(({ name }) => !pinned.has(name))
    .map(({ name, line }) => ({
      file: entry,
      line,
      message: `'${name}' is exported from ${entry} but not listed in its ${DECLARATION}.`
    }))
}

function removedViolations(
  declaration: string,
  exported: Exported[],
  pinned: Set<string>
): Violation[] {
  const names = new Set(exported.map(({ name }) => name))
  return [...pinned]
    .filter((name) => !names.has(name))
    .map((name) => ({
      file: declaration,
      line: 1,
      message: `'${name}' is listed in ${declaration} but the entry no longer exports it.`
    }))
}

function surfaceViolations(root: string, files: Set<string>): Violation[] {
  const entry = `${root}/${ENTRY}`
  const declaration = `${root}/${DECLARATION}`
  if (!files.has(entry) || !files.has(declaration)) return []
  const text = readRepoFile(entry)
  const exported = exportsOf(text)
  const pinned = new Set(declarationNames(readRepoFile(declaration)))
  return [
    ...starViolations(entry, text),
    ...addedViolations(entry, exported, pinned),
    ...removedViolations(declaration, exported, pinned)
  ]
}

const check: GuardCheck = {
  id: 'module-public-surface',
  description: `Each module's ${ENTRY} exports exactly the names listed in its ${DECLARATION}.`,
  why: 'A module entry is all consumers can reach, so every change to it is a deliberate API change reviewed alongside its declaration.',
  fix: `Keep the export inside the module if consumers do not need it; if they do, add or remove the name in ${DECLARATION} in the same change.`,
  run(): Violation[] {
    const files = trackedFiles()
    const present = new Set(files)
    return moduleRoots(files).flatMap((root) => surfaceViolations(root, present))
  }
}

export default check
