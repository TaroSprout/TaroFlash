import { formatCount } from '@/utils/number'

export const COUNT_NUMBER_HEIGHT = 22
export const COUNT_NUMBER_GAP = 8

const WIDEST_DIGIT = 14.25
const WIDEST_SEPARATOR = 6.75

export function countNumberWidth(count: number): number {
  const text = formatCount(count)
  const digits = text.replace(/\D/g, '').length
  const separators = text.length - digits

  return digits * WIDEST_DIGIT + separators * WIDEST_SEPARATOR
}
