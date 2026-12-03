import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { REPO_ROOT, lineOf, readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

type SelectorMap = { block: string; elements: string[]; dynamic?: string[] }

const SCANNED_SOURCES = /\.(vue|ts)$/

function isSelectorMap(value: unknown): value is SelectorMap {
  const map = value as SelectorMap
  return typeof map?.block === 'string' && Array.isArray(map.elements)
}

async function mapsIn(file: string): Promise<SelectorMap[]> {
  const module = await import(pathToFileURL(resolve(REPO_ROOT, file)).href)
  return Object.values(module).filter(isSelectorMap)
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function writtenStatic(sources: string, testid: string): boolean {
  return new RegExp(`${escaped(testid)}(?![\\w-]|\\$\\{)`).test(sources)
}

function writtenDynamic(sources: string, prefix: string): boolean {
  return sources.includes(`${prefix}\${`)
}

function locate(file: string, text: string, name: string, testid: string): Violation {
  const quoted = Math.max(text.indexOf(`'${name}'`), 0)
  return {
    file,
    line: lineOf(text, quoted),
    message: `${testid} is declared in the selector map but nothing in src/** writes it`
  }
}

async function deadIn(file: string, sources: string): Promise<Violation[]> {
  const text = readRepoFile(file)
  const maps = await mapsIn(file)
  return maps.flatMap(({ block, elements, dynamic = [] }) => [
    ...elements
      .filter((element) => !writtenStatic(sources, `${block}__${element}`))
      .map((element) => locate(file, text, element, `${block}__${element}`)),
    ...dynamic
      .filter((prefix) => !writtenDynamic(sources, `${block}__${prefix}`))
      .map((prefix) => locate(file, text, prefix, `${block}__${prefix}…`))
  ])
}

const check: GuardCheck = {
  id: 'no-dead-testid-in-section',
  description:
    'Every block__element a tests/support selectors.js declares is written by some file in src/**.',
  why: 'A selector-map entry nothing renders makes its getter return an empty wrapper, so a renamed testid passes `exists() === false` checks silently instead of failing.',
  fix: 'Point the entry at the testid the component really writes, or delete the entry and the getter built on it.',
  async run(): Promise<Violation[]> {
    const sources = trackedFiles('src')
      .filter((file) => SCANNED_SOURCES.test(file))
      .map(readRepoFile)
      .join('\n')
    const maps = trackedFiles('tests/support/**/selectors.js')
    const found = await Promise.all(maps.map((file) => deadIn(file, sources)))
    return found.flat()
  }
}

export default check
