import { clamp } from '@/utils/clamp'
import type { TableSpace } from './stage'

export type MockedSizes = {
  mobile: number
  duo_portrait: number
  desktop: number
  duo_closed: number
  duo_landscape: number
}

const MOBILE_WIDTH = 390
const DUO_PORTRAIT_WIDTH = 669
const DESKTOP_WIDTH = 1440
const DUO_CLOSED_WIDTH = 466
const DUO_LANDSCAPE_WIDTH = 951

const SHORT_HEIGHT = 678
const TALL_HEIGHT = 844

export function mockedSize(sizes: MockedSizes, { width, height }: TableSpace): number {
  const to_landscape = progressOf(width, DUO_CLOSED_WIDTH, DUO_LANDSCAPE_WIDTH)
  const to_portrait = progressOf(width, MOBILE_WIDTH, DUO_PORTRAIT_WIDTH)
  const to_desktop = progressOf(width, DUO_PORTRAIT_WIDTH, DESKTOP_WIDTH)
  const to_tall = progressOf(height, SHORT_HEIGHT, TALL_HEIGHT)

  const short = blend(sizes.duo_closed, sizes.duo_landscape, to_landscape)
  const upright = blend(sizes.mobile, sizes.duo_portrait, to_portrait)
  const tall = blend(upright, sizes.desktop, to_desktop)

  return blend(short, tall, to_tall)
}

function progressOf(value: number, start: number, end: number): number {
  return clamp((value - start) / (end - start), 0, 1)
}

function blend(from: number, to: number, progress: number): number {
  return from + (to - from) * progress
}
