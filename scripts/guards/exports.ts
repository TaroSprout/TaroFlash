import { lineOf } from './files.ts'

const LIST_EXPORT = /\bexport\s+(?:type\s+)?\{([^}]*)\}/g
const DESTRUCTURED_EXPORT = /\bexport\s+(?:const|let|var)\s+\{([^}]*)\}/g
const NAMED_EXPORT =
  /\bexport\s+(?:declare\s+)?(?:async\s+)?(?:const|let|var|function\*?|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/g
const DEFAULT_EXPORT = /\bexport\s+default\b/g
const STAR_EXPORT = /\bexport\s+(?:type\s+)?\*/g

export type Exported = { name: string; line: number }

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

export function exportsOf(text: string): Exported[] {
  return [
    ...listExports(text, LIST_EXPORT),
    ...listExports(text, DESTRUCTURED_EXPORT),
    ...namedExports(text, NAMED_EXPORT),
    ...namedExports(text, DEFAULT_EXPORT, 'default')
  ]
}

export function starExportLines(text: string): number[] {
  return [...text.matchAll(STAR_EXPORT)].map((match) => lineOf(text, match.index))
}

export function declarationNames(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}
