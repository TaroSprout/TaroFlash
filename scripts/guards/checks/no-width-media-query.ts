import { lineOf, readRepoFile, trackedFiles } from '../files.ts'
import type { GuardCheck, Violation } from '../types.ts'

const MEDIA_WIDTH = /@media[^{;"'`\n]*width/g
const MEDIA_STRING =
  /(?<=['"`]|\b(?:and|not|only)\s+)\(\s*(?:(?:(?:min|max)-)?(?:device-)?width\s*[:<>=]|[\d.]+[a-z%]*\s*[<>]=?\s*width)/g
const VIEWPORT_VARIANT =
  /(?<![\w@-])(?:(?:max-)?(?:xs|sm|msm|md|mlg|lg|mxl|xl|2xl)|min-\[[^\]\s]+\]|max-\[[^\]\s]+\]):(?=[a-z[!@(-])/g

const VIEWPORT_WIDTH_READ =
  /\b(?:(?:inner|outer)Width|screen\s*\??\.\s*(?:width|availWidth)|visualViewport\s*\??\.\s*width|documentElement\s*\??\.\s*clientWidth)\b/g

const MEASURER_DIR = 'src/layout-context/measurers/'

const MESSAGES = {
  media: 'Width media queries are retired; size against the named container or column tokens',
  matchMedia: 'Width media strings are retired; read the layout context instead of the viewport',
  variant: 'Viewport breakpoint variants are retired; use a container-width variant',
  viewportRead: 'Viewport width reads are retired; read the layout context instead of the viewport'
}

function collect(
  file: string,
  text: string,
  pattern: RegExp,
  message: string,
  seen: Set<string>,
  found: Violation[]
): void {
  for (const match of text.matchAll(pattern)) {
    const line = lineOf(text, match.index)
    const key = `${file}:${line}`
    if (seen.has(key)) continue
    seen.add(key)
    found.push({ file, line, message })
  }
}

const check: GuardCheck = {
  id: 'no-width-media-query',
  description:
    'No viewport-width media queries, width media strings, viewport breakpoint variants, or viewport width reads',
  why: 'Layout responds to the container and column it sits in, read through the layout context, never to the viewport width.',
  fix: 'Swap the media query or breakpoint variant for a container-width variant or the column tokens, and replace a viewport width read with the layout context value.',
  run() {
    const found: Violation[] = []
    const files = trackedFiles('src').filter((file) => /\.(css|vue|ts)$/.test(file))
    for (const file of files) {
      const text = readRepoFile(file)
      const seen = new Set<string>()
      collect(file, text, MEDIA_WIDTH, MESSAGES.media, seen, found)
      collect(file, text, MEDIA_STRING, MESSAGES.matchMedia, seen, found)
      collect(file, text, VIEWPORT_VARIANT, MESSAGES.variant, seen, found)
      if (!file.startsWith(MEASURER_DIR)) {
        collect(file, text, VIEWPORT_WIDTH_READ, MESSAGES.viewportRead, seen, found)
      }
    }
    return found
  }
}

export default check
