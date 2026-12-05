const GROWTH = '(100cqi - 52px)'

export function fluidOffset(small_px: number, slope: number): string {
  return `calc(${small_px}px + ${GROWTH} * ${slope})`
}

export function fluidSize(small_px: number, slope: number): string {
  return `max(${small_px}px, ${fluidOffset(small_px, slope)})`
}
