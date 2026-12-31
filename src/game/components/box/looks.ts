export type BoxLook = 'closed' | 'selected' | 'opened'

export type BoxGroup = { name: string }

export type Bounds = { x: number; y: number; width: number; height: number }

type BoxLookSize = {
  wood: Bounds
  lid: Bounds
  name: { top: number; size: number }
}

export const BOX_LOOKS: Readonly<Record<BoxLook, BoxLookSize>> = {
  closed: {
    wood: { x: 9.35, y: 1.33, width: 168, height: 325.68 },
    lid: { x: 15.46, y: 1.33, width: 155.83, height: 270.85 },
    name: { top: 226, size: 22.71 }
  },
  selected: {
    wood: { x: 12.24, y: 1.28, width: 230, height: 525.65 },
    lid: { x: 20.95, y: 1.28, width: 212.67, height: 361.98 },
    name: { top: 301, size: 28 }
  },
  opened: {
    wood: { x: 16.11, y: 2.21, width: 291.39, height: 564.88 },
    lid: { x: 27.13, y: -413.68, width: 269.45, height: 458.63 },
    name: { top: 381.36, size: 35.47 }
  }
}

export function viewBoxOf({ x, y, width, height }: Bounds): string {
  return `${x} ${y} ${width} ${height}`
}
