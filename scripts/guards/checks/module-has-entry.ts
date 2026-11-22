import { basename, dirname } from 'node:path'
import { trackedFiles } from '../files.ts'
import { isEntryFile, moduleOf } from '../../lint-rules/modules.js'
import type { GuardCheck, Violation } from '../types.ts'

function moduleEntries(files: string[]): Map<string, boolean> {
  const modules = new Map<string, boolean>()
  for (const file of files) {
    const root = moduleOf(file)
    if (root === null) continue
    const isRootEntry = dirname(file) === root && isEntryFile(basename(file))
    modules.set(root, (modules.get(root) ?? false) || isRootEntry)
  }
  return modules
}

const check: GuardCheck = {
  id: 'module-has-entry',
  description: 'Every module folder has an index file that outside code imports it through.',
  why: 'A module folder is imported only through its index file, so its public surface is one file and its internals stay free to move.',
  fix: 'Add an index.ts at the module root that re-exports exactly what outside code imports.',
  run(): Violation[] {
    const modules = moduleEntries(trackedFiles('src/**'))
    return [...modules]
      .filter(([, hasEntry]) => !hasEntry)
      .map(([root]) => ({
        file: root,
        line: 1,
        message: `${root} has no index file. Add ${root}/index.ts re-exporting what outside code imports.`
      }))
  }
}

export default check
