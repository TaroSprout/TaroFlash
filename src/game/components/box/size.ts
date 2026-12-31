export type BoxLook = 'closed' | 'selected' | 'opened'

export type BoxGroup = { name: string }

export type Bounds = { x: number; y: number; width: number; height: number }

export const BODY: Bounds = { x: 12.24, y: 81.06, width: 230, height: 445.87 }

export const LID = { x: 20.95, width: 212.67, height: 361.98 }

export const LID_NAME = { top: 301, size: 28 }

export const LID_RISE = { shut: 0, ajar: 79.78, up: 328.27 }

export function viewBoxOf({ x, y, width, height }: Bounds): string {
  return `${x} ${y} ${width} ${height}`
}
