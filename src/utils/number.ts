import { currentLocale } from '@/i18n'

export function formatCount(value: number, locale: string = currentLocale()): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value)
}

const ROMAN_STEPS: Readonly<Record<string, number>> = {
  M: 1000,
  CM: 900,
  D: 500,
  CD: 400,
  C: 100,
  XC: 90,
  L: 50,
  XL: 40,
  X: 10,
  IX: 9,
  V: 5,
  IV: 4,
  I: 1
}

export function romanNumeral(value: number): string {
  let left = value
  let numeral = ''

  for (const [letters, step] of Object.entries(ROMAN_STEPS)) {
    const count = Math.floor(left / step)

    numeral += letters.repeat(count)
    left -= count * step
  }

  return numeral
}
