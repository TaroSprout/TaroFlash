import { trackedFiles } from '../files.ts'
import { DECLARATION, ENTRY, moduleRoots } from '../modules.ts'
import type { GuardCheck, Violation } from '../types.ts'

function missing(root: string, files: Set<string>): Violation[] {
  return [ENTRY, DECLARATION]
    .filter((name) => !files.has(`${root}/${name}`))
    .map((name) => ({
      file: root,
      line: 1,
      message: `${root} has no ${name}. Add ${root}/${name} so the module has a declared public surface.`
    }))
}

const check: GuardCheck = {
  id: 'module-shape',
  description: `Every module has an ${ENTRY} public entry and a ${DECLARATION} listing its exports.`,
  why: 'A module is closed by default, so it gets one public entry and a declared export list the moment its folder exists.',
  fix: `Add ${ENTRY} at the module root re-exporting what consumers need, and ${DECLARATION} beside it naming each export, one per line.`,
  run(): Violation[] {
    const files = trackedFiles()
    const present = new Set(files)
    return moduleRoots(files).flatMap((root) => missing(root, present))
  }
}

export default check
