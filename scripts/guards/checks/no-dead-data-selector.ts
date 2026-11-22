import { lineOf, readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const ATTRIBUTES_SET_BY_THIRD_PARTY_LIBRARIES = new Set<string>([])

const NON_STYLING_ATTRIBUTES = new Set<string>(['testid'])

const SELECTOR_PATTERNS: RegExp[] = [
  /(?<![\w-])(?:[\w-]+-)?data-\[([a-z][\w-]*)/g,
  /(?<![\w-])(?:[\w-]+-)?data-([a-z][\w-]*)(?=:)/g,
  /\[data-([a-z][\w-]*)(?=[\]=~|^$*\s])/g
]

const TAG_OR_KEY_WRITER = /(?<![\w\-[])data-([a-z][\w-]*)(?![\w-]*:(?!=))/g

const DATASET_WRITERS: RegExp[] = [
  /\bdataset\.([a-zA-Z]\w*)\s*=(?!=)/g,
  /\bdataset\[\s*['"]([\w-]+)['"]\s*\]\s*=(?!=)/g
]

const ATTRIBUTE_READER_BEFORE = /(?:getAttribute|hasAttribute|removeAttribute)\(\s*['"]$/

const SCANNED_FILES = /\.(vue|ts|tsx|css)$/

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
}

function isIgnored(name: string): boolean {
  return NON_STYLING_ATTRIBUTES.has(name) || ATTRIBUTES_SET_BY_THIRD_PARTY_LIBRARIES.has(name)
}

function isReaderCall(text: string, index: number): boolean {
  return ATTRIBUTE_READER_BEFORE.test(text.slice(Math.max(0, index - 30), index))
}

function writersIn(text: string): string[] {
  const tagged = [...text.matchAll(TAG_OR_KEY_WRITER)]
    .filter((match) => !isReaderCall(text, match.index))
    .map((match) => match[1]!)
  const dataset = DATASET_WRITERS.flatMap((pattern) =>
    [...text.matchAll(pattern)].map((match) => kebab(match[1]!))
  )
  return [...tagged, ...dataset]
}

function collectWriters(sources: Map<string, string>): Set<string> {
  return new Set([...sources.values()].flatMap(writersIn))
}

function deadSelectorsIn(file: string, text: string, writers: Set<string>): Violation[] {
  const hits = SELECTOR_PATTERNS.flatMap((pattern) =>
    [...text.matchAll(pattern)].map((match) => ({ name: match[1]!, index: match.index }))
  )
  const dead = hits.filter(({ name }) => !isIgnored(name) && !writers.has(name))
  const unique = new Map(dead.map((hit) => [`${hit.name}@${hit.index}`, hit]))
  return [...unique.values()].map(({ name, index }) => ({
    file,
    line: lineOf(text, index),
    message: `selector on data-${name} but nothing in src/** writes it`
  }))
}

const check: GuardCheck = {
  id: 'no-dead-data-selector',
  description:
    'A data-attribute selector must have at least one writer for that attribute name in src/**.',
  why: 'A data-attribute selector that nothing writes is dead styling or dead logic, and it misstates which states a component exposes.',
  fix: 'Delete the selector, or point it at the attribute the component really writes; a state that needs styling gets its data-attribute written by the component that owns that state.',
  run(): Violation[] {
    const files = trackedFiles('src').filter((file) => SCANNED_FILES.test(file))
    const sources = new Map(files.map((file) => [file, readRepoFile(file)]))
    const writers = collectWriters(sources)
    return [...sources].flatMap(([file, text]) => deadSelectorsIn(file, text, writers))
  }
}

export default check
