import { seconds } from './timing'

export type Rgb = [number, number, number]

export type TokenColors = Record<string, Rgb>

export type FinishTokens = { colours: TokenColors; sweep_delay: number }

export const SWEEP_DELAY_TOKEN = '--finish-sweep-delay'

const parsed = new Map<string, Rgb | null>()
let scratch: CanvasRenderingContext2D | null | undefined

function scratchContext() {
  if (scratch !== undefined) return scratch

  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  scratch = canvas.getContext('2d', { willReadFrequently: true })

  return scratch
}

function sample(context: CanvasRenderingContext2D, css_colour: string): Rgb | null {
  context.clearRect(0, 0, 1, 1)
  context.fillStyle = 'transparent'
  context.fillStyle = css_colour
  context.fillRect(0, 0, 1, 1)

  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data

  if (a === 0) return null

  return [r / 255, g / 255, b / 255]
}

export function parseColour(css_colour: string): Rgb | null {
  const key = css_colour.trim()

  if (parsed.has(key)) return parsed.get(key) ?? null

  const context = scratchContext()

  if (!context || key === '') return null

  const colour = sample(context, key)
  parsed.set(key, colour)

  return colour
}

function readColours(style: CSSStyleDeclaration, names: readonly string[]) {
  const colours: TokenColors = {}

  for (const name of names) {
    const value = style.getPropertyValue(name)
    const colour = parseColour(value)

    if (!colour) return null

    colours[name] = colour
  }

  return colours
}

export function readFinishTokens(root: Element, names: readonly string[]): FinishTokens | null {
  const style = getComputedStyle(root)
  const colours = readColours(style, names)

  if (!colours) return null

  const delay = style.getPropertyValue(SWEEP_DELAY_TOKEN)

  return { colours, sweep_delay: seconds(delay) }
}
