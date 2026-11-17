import { SHEET_POINTS, type SheetPoint } from '../types.ts'

export const SPACING_PX = 4

export type SheetPointSize = { width: number; height?: number }

export function sheetPointSize(point: SheetPoint): SheetPointSize {
  const [width, height] = point.split('x').map((units) => Number(units) * SPACING_PX)

  return height === undefined ? { width } : { width, height }
}

function belowWidth(width: number): string {
  return `not all and (min-width: ${width}px)`
}

export function sheetPointMedia(point: SheetPoint): string {
  const { width, height } = sheetPointSize(point)
  const clauses = [belowWidth(width)]

  if (height !== undefined) clauses.push(`not all and (min-height: ${height}px)`)

  return clauses.join(', ')
}

export function sheetPointFlushMedia(point: SheetPoint): string {
  return belowWidth(sheetPointSize(point).width)
}

export { SHEET_POINTS }
