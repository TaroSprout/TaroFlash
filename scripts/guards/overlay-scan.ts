import { lineOf, readRepoFile, trackedFiles } from './files.ts'
import type { Violation } from './types.ts'

export const OVERLAY_ONLY = ['src/overlay/']
export const OVERLAY_AND_FRAME = ['src/overlay/', 'src/layout-context/']

function blank(match: string): string {
  return match.replace(/[^\n]/g, ' ')
}

function stripComments(file: string, text: string): string {
  const withoutBlocks = text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, blank)
  if (file.endsWith('.css')) return withoutBlocks
  return withoutBlocks.replace(
    /(^|\s)\/\/.*$/gm,
    (match, lead: string) => lead + blank(match.slice(lead.length))
  )
}

export function scanSource(
  extensions: string[],
  exempt: string[],
  patterns: RegExp[],
  message: string
): Violation[] {
  const files = trackedFiles('src').filter(
    (file) =>
      extensions.some((ext) => file.endsWith(ext)) &&
      !file.endsWith('.gen.css') &&
      !exempt.some((dir) => file.startsWith(dir))
  )
  const violations = files.flatMap((file) => {
    const text = stripComments(file, readRepoFile(file))
    return patterns.flatMap((pattern) =>
      [...text.matchAll(new RegExp(pattern.source, `${pattern.flags}gm`))].map((match) => ({
        file,
        line: lineOf(text, match.index),
        message
      }))
    )
  })

  return violations.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
}
