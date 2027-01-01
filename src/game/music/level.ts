const FULL_LEVEL = 80
const LEVEL_CURVE = 1.6

export function gainAt(level: number, trim: number): number {
  return (level / FULL_LEVEL) ** LEVEL_CURVE * trim
}
