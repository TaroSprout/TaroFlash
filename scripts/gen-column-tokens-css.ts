import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import {
  COLUMN_TOKENS,
  columnOf,
  variantOf,
  type KnownColumnToken
} from '../src/utils/width-lines.ts'

const OUT = fileURLToPath(new URL('../src/styles/column-tokens.gen.css', import.meta.url))

const HEADER = `/* GENERATED FILE — DO NOT EDIT.
 *
 * Source: src/utils/width-lines.ts
 * Regenerate: pnpm gen:column-tokens-css
 */
`

const tokens = Object.keys(COLUMN_TOKENS) as KnownColumnToken[]

function themeLine(token: KnownColumnToken): string {
  return `  ${token}: ${COLUMN_TOKENS[token]}px;`
}

function variant(name: string, condition: string, column: string): string {
  return [
    `@custom-variant ${name} {`,
    `  @container ${column} (${condition}) {`,
    '    @slot;',
    '  }',
    '}'
  ].join('\n')
}

function tokenVariants(token: KnownColumnToken): string[] {
  const name = variantOf(token)
  const column = columnOf(token)
  const px = COLUMN_TOKENS[token]

  return [
    variant(name, `width >= ${px}px`, column),
    variant(`max-${name}`, `width < ${px}px`, column)
  ]
}

export function render(): string {
  const theme = ['@theme {', ...tokens.map(themeLine), '}'].join('\n')
  const variants = tokens.flatMap(tokenVariants)

  return `${HEADER}\n${[theme, ...variants].join('\n\n')}\n`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUT, render())

  // eslint-disable-next-line no-console -- codegen CLI: status line is the intended output
  console.log(`Wrote ${tokens.length} column tokens to ${OUT}`)
}
