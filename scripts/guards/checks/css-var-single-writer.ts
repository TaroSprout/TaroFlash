import { lineOf, readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const FRAME_PROPERTY_PREFIXES = [
  '--dock-',
  '--bottom-dock-',
  '--side-dock-',
  '--mobile-dock-',
  '--frame-',
  '--header-',
  '--content-',
  '--lane-'
]

const EXCLUDED_PREFIXES = ['--content-grid-']

const DECLARATION = /(?<![\w-])(--[a-z][a-z0-9-]*)['"]?\s*:/g
const SET_PROPERTY = /setProperty\(\s*['"`](--[a-z][a-z0-9-]*)['"`]/g

type Write = { file: string; line: number; name: string }

function isFrameProperty(name: string): boolean {
  if (EXCLUDED_PREFIXES.some((prefix) => name.startsWith(prefix))) return false
  return FRAME_PROPERTY_PREFIXES.some((prefix) => name.startsWith(prefix))
}

function writesIn(file: string): Write[] {
  const text = readRepoFile(file)
  const matches = [...text.matchAll(DECLARATION), ...text.matchAll(SET_PROPERTY)]
  return matches
    .filter((match) => isFrameProperty(match[1]))
    .map((match) => ({ file, line: lineOf(text, match.index), name: match[1] }))
}

const check: GuardCheck = {
  id: 'css-var-single-writer',
  description:
    'Every frame/dock/header geometry custom property is written by exactly one file; a property written in several files reports every write site.',
  why: 'Each frame, dock, header, content, and lane geometry variable has one owning file, so its value never depends on which stylesheet or script wrote it last.',
  fix: 'Keep the write in the file that owns that geometry and make every other site read the variable; a site needing a different value gets its own variable published by the owner, never a second write.',
  run() {
    const files = trackedFiles('src/**/*.css', 'src/**/*.vue', 'src/**/*.ts')
    const byName = new Map<string, Write[]>()
    for (const file of files) {
      for (const write of writesIn(file)) {
        byName.set(write.name, [...(byName.get(write.name) ?? []), write])
      }
    }

    const violations: Violation[] = []
    for (const [name, writes] of byName) {
      const writerFiles = [...new Set(writes.map((write) => write.file))].sort()
      if (writerFiles.length < 2) continue
      for (const write of writes) {
        const others = writerFiles.filter((file) => file !== write.file)
        violations.push({
          file: write.file,
          line: write.line,
          message: `${name} is also written in ${others.join(', ')}`
        })
      }
    }
    return violations
  }
}

export default check
