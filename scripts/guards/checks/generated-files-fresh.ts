import { render as renderColumnTokens } from '../../gen-column-tokens-css.ts'
import { render as renderMotion } from '../../gen-motion-css.ts'
import { render as renderPalettes } from '../../gen-palette-css.ts'
import { readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

type Generator = {
  file: string
  script: string
  render: () => string
}

const GENERATORS: Generator[] = [
  { file: 'src/styles/palettes.gen.css', script: 'gen:palette-css', render: renderPalettes },
  { file: 'src/styles/motion.gen.css', script: 'gen:motion-css', render: renderMotion },
  {
    file: 'src/styles/column-tokens.gen.css',
    script: 'gen:column-tokens-css',
    render: renderColumnTokens
  }
]

function firstDifferingLine(expected: string, actual: string): number {
  const expectedLines = expected.split('\n')
  const actualLines = actual.split('\n')
  const length = Math.max(expectedLines.length, actualLines.length)

  for (let index = 0; index < length; index++) {
    if (expectedLines[index] !== actualLines[index]) return index + 1
  }

  return 1
}

function staleViolation({ file, script, render }: Generator): Violation | null {
  let committed: string

  try {
    committed = readRepoFile(file)
  } catch {
    return { file, line: 1, message: `Generated file is missing; run \`${script}\`` }
  }

  const expected = render()
  if (committed === expected) return null

  return {
    file,
    line: firstDifferingLine(expected, committed),
    message: `Generated file is stale or hand-edited; run \`${script}\``
  }
}

function unknownGenerated(): Violation[] {
  const known = new Set(GENERATORS.map((generator) => generator.file))

  return trackedFiles('src')
    .filter((file) => /\.gen\./.test(file) && !known.has(file))
    .map((file) => ({ file, line: 1, message: 'Generated file has no known generator' }))
}

const check: GuardCheck = {
  id: 'generated-files-fresh',
  description: 'Committed *.gen.* files match what their generator emits',
  why: 'A *.gen.* file is pure generator output, so a hand edit is lost on the next regeneration and the real source of truth drifts.',
  fix: 'Change the generator or its input and rerun the generator script the violation names; a new generated file gets a generator registered in this check, never a hand-written body.',
  run: () => {
    const stale = GENERATORS.map(staleViolation).filter(
      (violation): violation is Violation => violation !== null
    )

    return [...stale, ...unknownGenerated()]
  }
}

export default check
