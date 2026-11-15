import { readRepoFile } from './files.ts'
import type { Violation } from './types.ts'

export const MAX_FILE_LINES = 250

function isCommentLine(line: string, state: { inBlock: boolean }): boolean {
  if (state.inBlock) {
    state.inBlock = !line.includes('*/')
    return true
  }
  if (line.startsWith('//')) return true
  if (!line.startsWith('/*')) return false
  state.inBlock = !line.includes('*/')
  return true
}

export function countCodeLines(text: string, stripComments: boolean): number {
  const state = { inBlock: false }
  let count = 0
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (stripComments && isCommentLine(line, state)) continue
    count++
  }
  return count
}

export function excessLineViolations(
  files: string[],
  stripComments: boolean,
  label: string
): Violation[] {
  const violations: Violation[] = []
  for (const file of files) {
    const total = countCodeLines(readRepoFile(file), stripComments)
    for (let over = 1; over <= total - MAX_FILE_LINES; over++) {
      violations.push({
        file,
        line: MAX_FILE_LINES + over,
        message: `${label} has ${total} non-blank lines, limit is ${MAX_FILE_LINES}`
      })
    }
  }
  return violations
}
