import { lineOf, readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const MESSAGE = "Geometry lengths come from a token or the frame's published variables"
const ALLOWED_LITERALS = new Set(['0px', '1px'])
const LENGTH = /(?<![\w.-])\d*\.?\d+(?:px|rem)\b/g
const ARBITRARY_VALUE = /\[[^\]\s]*\]/g
const DECLARATION = /(?:^|[{;])[ \t]*((?:--)?[a-z][\w-]*)[ \t]*:[ \t]*([^;{}]+)/gm
const BARE_LENGTH = /^\d*\.?\d+(?:px|rem)$/
const QUOTED = /'[^'\n]*'|"[^"\n]*"|`[^`]*`/g
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/g

function hasMagicLength(value: string): boolean {
  const literals = value.match(LENGTH) ?? []
  return literals.some((literal) => !ALLOWED_LITERALS.has(literal))
}

function namesFixedSize(property: string, value: string): boolean {
  return property.startsWith('--') && BARE_LENGTH.test(value.trim())
}

function withoutStyleBlocks(text: string): string {
  return text.replace(STYLE_BLOCK, (block) => block.replace(/[^\n]/g, ' '))
}

function scanMarkupAndScript(file: string, text: string, found: Violation[]): void {
  const source = withoutStyleBlocks(text)
  const seen = new Set<number>()
  const hits = [...text.matchAll(ARBITRARY_VALUE), ...source.matchAll(QUOTED)]
  for (const match of hits) {
    if (!hasMagicLength(match[0])) continue
    const line = lineOf(source, match.index)
    if (seen.has(line)) continue
    seen.add(line)
    found.push({ file, line, message: MESSAGE })
  }
}

function scanDeclarations(
  file: string,
  css: string,
  offset: number,
  source: string,
  found: Violation[],
  allowTokens = false
): void {
  for (const match of css.matchAll(DECLARATION)) {
    const [, property, value] = match
    if (allowTokens && namesFixedSize(property, value)) continue
    if (!hasMagicLength(value)) continue
    const line = lineOf(source, offset + match.index)
    found.push({ file, line, message: MESSAGE })
  }
}

function scanStyleBlocks(file: string, text: string, found: Violation[]): void {
  for (const block of text.matchAll(STYLE_BLOCK)) {
    const offset = block.index + block[0].indexOf(block[1])
    scanDeclarations(file, block[1], offset, text, found, true)
  }
}

const check: GuardCheck = {
  id: 'no-magic-lengths-in-geometry',
  description: 'Dock and layout-context geometry uses tokens, not raw px/rem literals',
  why: "Dock and layout-context geometry derives from tokens and the frame's published variables, so one token change resizes the frame consistently.",
  fix: 'Replace the literal with the matching token or frame variable (0px and 1px are allowed); a length with no token yet gets a new token, never an inline value.',
  run() {
    const found: Violation[] = []
    const files = trackedFiles(
      'src/components/dock',
      'src/composables/dock',
      'src/components/layout-kit/anchored-popover',
      'src/layout-context'
    ).filter((file) => /\.(css|vue|ts)$/.test(file))
    for (const file of files) {
      const text = readRepoFile(file)
      if (file.endsWith('.css')) scanDeclarations(file, text, 0, text, found, true)
      else scanStyleBlocks(file, text, found)
      if (!file.endsWith('.css')) scanMarkupAndScript(file, text, found)
    }
    return found
  }
}

export default check
