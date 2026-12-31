export type BoxLook = 'closed' | 'selected' | 'opened'

export type BoxGroup = { name: string }

export type Bounds = { x: number; y: number; width: number; height: number }

type BoxLookSize = {
  wood: Bounds
  lid: Bounds
  name: { top: number; size: number }
}

const SLIDING: BoxLookSize = {
  wood: { x: 12.24, y: 81.06, width: 230, height: 445.87 },
  lid: { x: 20.95, y: 1.28, width: 212.67, height: 361.98 },
  name: { top: 301, size: 28 }
}

export const LID_TRAVEL = SLIDING.wood.y - SLIDING.lid.y

export const BOX_LOOKS: Readonly<Record<BoxLook, BoxLookSize>> = {
  closed: SLIDING,
  selected: SLIDING,
  opened: {
    wood: { x: 16.11, y: 2.21, width: 291.39, height: 564.88 },
    lid: { x: 27.13, y: -413.68, width: 269.45, height: 458.63 },
    name: { top: 381.36, size: 35.47 }
  }
}

export function viewBoxOf({ x, y, width, height }: Bounds): string {
  return `${x} ${y} ${width} ${height}`
}
