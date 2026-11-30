import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { stubCanvasContexts, stubTokens } from './fakes'

let tokens

beforeEach(async () => {
  vi.resetModules()
  stubCanvasContexts()
  tokens = await import('@/utils/finish/tokens')
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('parseColour', () => {
  test('parses a colour to 0..1 channels', () => {
    expect(tokens.parseColour('rgb(255, 0, 51)')).toEqual([1, 0, 0.2])
  })

  test('returns null for transparent, empty or unparseable values', () => {
    expect(tokens.parseColour('transparent')).toBeNull()
    expect(tokens.parseColour('')).toBeNull()
    expect(tokens.parseColour('not-a-colour')).toBeNull()
  })

  test('caches each string so it samples the scratch canvas once', () => {
    tokens.parseColour('rgb(1, 2, 3)')
    tokens.parseColour('rgb(1, 2, 3)')
    const scratch = HTMLCanvasElement.prototype.getContext.mock.results[0].value

    expect(scratch.getImageData).toHaveBeenCalledTimes(1)
  })
})

describe('readFinishTokens', () => {
  test('reads every named token from one computed style', () => {
    stubTokens()
    const root = document.createElement('div')

    const read = tokens.readFinishTokens(root, ['--finish-base', '--finish-spark'])

    expect(getComputedStyle).toHaveBeenCalledTimes(1)
    expect(read.colours['--finish-spark']).toEqual([1, 1, 1])
    expect(read.sweep_delay).toBe(0.2)
  })

  test('returns null when any token is missing', () => {
    stubTokens({ '--finish-base': 'rgb(1, 2, 3)' })
    const root = document.createElement('div')

    expect(tokens.readFinishTokens(root, ['--finish-base', '--finish-spark'])).toBeNull()
  })
})
