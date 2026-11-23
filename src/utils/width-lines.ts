export type WidthLines = {
  side_dock: number
  desktop: number
}

export const WIDTH_LINES: Readonly<WidthLines> = Object.freeze({
  side_dock: 600,
  desktop: 1280
})

export type ColumnName = 'content' | 'dialog' | 'window' | 'reader'

export type ColumnToken = `--column-${ColumnName}-${string}`

export const COLUMN_TOKENS = Object.freeze({
  '--column-content-2xs': 440,
  '--column-content-xs': 484,
  '--column-content-sm': 584,
  '--column-content-msm': 720,
  '--column-content-md': 776,
  '--column-content-mlg': 840,
  '--column-content-lg': 928,
  '--column-content-mxl': 1024,
  '--column-content-xl': 1168,
  '--column-dialog-sm': 584,
  '--column-dialog-md': 624,
  '--column-window-msm': 640,
  '--column-reader-sm': 584,
  '--column-reader-md': 776,
  '--column-reader-lg': 928
} as const satisfies Record<ColumnToken, number>)

export type KnownColumnToken = keyof typeof COLUMN_TOKENS

export function columnOf(token: KnownColumnToken): ColumnName {
  return token.split('-')[3] as ColumnName
}

export function variantOf(token: KnownColumnToken): string {
  return token.replace('--column-', '')
}
