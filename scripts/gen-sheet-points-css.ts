import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { SHEET_POINTS, sheetPointSize } from '../src/overlay/placement/sheet-points.ts'

const OUT = fileURLToPath(new URL('../src/styles/overlay-downgrade.gen.css', import.meta.url))

function rule(point: string, media: string): string {
  const selector = `[data-sheet-below='${point}']`

  return [
    `  @media (${media}) {`,
    `    &:where(${selector}, ${selector} *) {`,
    '      @slot;',
    '    }',
    '  }'
  ].join('\n')
}

function pointRules(point: (typeof SHEET_POINTS)[number], include_height: boolean): string[] {
  const { width, height } = sheetPointSize(point)
  const rules = [rule(point, `width < ${width}px`)]

  if (include_height && height !== undefined) rules.push(rule(point, `height < ${height}px`))

  return rules
}

function variant(name: string, include_height: boolean): string {
  const rules = SHEET_POINTS.flatMap((point) => pointRules(point, include_height))

  return [`@custom-variant ${name} {`, ...rules, '}'].join('\n')
}

export function render(): string {
  const css = [variant('overlay-downgrade', true), variant('overlay-downgrade-flush', false)]

  return `${css.join('\n\n')}\n`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUT, render())

  // eslint-disable-next-line no-console -- codegen CLI: status line is the intended output
  console.log(`Wrote ${SHEET_POINTS.length} sheet points to ${OUT}`)
}
