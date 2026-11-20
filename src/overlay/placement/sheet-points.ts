import { SHEET_POINTS } from '../types.ts'

export const SPACING_PX = 4

export type SpacingPoint = `${number}` | `${number}x${number}`

export type SheetPointSize = { width: number; height?: number }

export function sheetPointSize(point: SpacingPoint): SheetPointSize {
  const [width, height] = point.split('x').map((units) => Number(units) * SPACING_PX)

  return height === undefined ? { width } : { width, height }
}

export { SHEET_POINTS }
