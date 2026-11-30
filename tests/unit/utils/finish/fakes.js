import { vi } from 'vite-plus/test'

export const TOKENS = {
  '--finish-base': 'rgb(240, 230, 210)',
  '--finish-spark': 'rgb(255, 255, 255)',
  '--finish-highlight': 'rgb(250, 240, 200)',
  '--finish-sheen-0': 'rgb(10, 20, 30)',
  '--finish-sheen-1': 'rgb(40, 50, 60)',
  '--finish-sheen-2': 'rgb(70, 80, 90)',
  '--finish-sheen-3': 'rgb(100, 110, 120)',
  '--finish-iris-0': 'rgb(255, 0, 0)',
  '--finish-iris-1': 'rgb(0, 255, 0)',
  '--finish-iris-2': 'rgb(0, 0, 255)',
  '--finish-iris-3': 'rgb(255, 255, 0)',
  '--finish-iris-4': 'rgb(0, 255, 255)'
}

function rgbaOf(fill) {
  const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(fill)

  if (!match) return [0, 0, 0, 0]

  return [Number(match[1]), Number(match[2]), Number(match[3]), 255]
}

export function fake2d() {
  let fill = 'transparent'

  return {
    get fillStyle() {
      return fill
    },
    set fillStyle(value) {
      if (value === 'transparent' || value.startsWith('rgb(')) fill = value
    },
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    transferFromImageBitmap: vi.fn(),
    getImageData: vi.fn(() => ({ data: rgbaOf(fill) }))
  }
}

export function stubCanvasContexts() {
  const contexts = new Map()

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (type) {
    if (!contexts.has(this)) contexts.set(this, { type, context: fake2d() })
    return contexts.get(this).context
  })

  return contexts
}

export function stubTokens(tokens = TOKENS) {
  const values = { ...tokens }

  vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({
    getPropertyValue: (name) => values[name] ?? ''
  }))

  return values
}

export function fakeGl(canvas, { compiles = true } = {}) {
  const loseContext = vi.fn()
  const known = {
    canvas,
    getShaderParameter: vi.fn(() => compiles),
    getProgramParameter: vi.fn(() => compiles),
    getShaderInfoLog: vi.fn(() => 'syntax error'),
    getProgramInfoLog: vi.fn(() => ''),
    isContextLost: vi.fn(() => false),
    getExtension: vi.fn(() => ({ loseContext })),
    loseContext
  }

  return new Proxy(known, {
    get(target, prop) {
      if (!(prop in target)) target[prop] = vi.fn(() => ({}))
      return target[prop]
    }
  })
}

export function fakeGlCanvas(options) {
  const listeners = new Map()
  const canvas = {
    width: 1,
    height: 1,
    addEventListener: vi.fn((type, listener) => listeners.set(type, listener)),
    removeEventListener: vi.fn((type) => listeners.delete(type)),
    fire(type) {
      const event = { type, preventDefault: vi.fn() }
      listeners.get(type)?.(event)
      return event
    }
  }
  canvas.gl = fakeGl(canvas, options)
  canvas.getContext = vi.fn(() => canvas.gl)

  return canvas
}

export function fakeHost(options = {}) {
  const frames = new Map()
  let next_frame = 0
  const canvases = []
  const motion = new Set()
  const sizes = new Map()
  const themes = new Set()
  let reduced = options.reduced ?? false
  const host = {
    requestFrame: vi.fn((callback) => {
      next_frame += 1
      frames.set(next_frame, callback)
      return next_frame
    }),
    cancelFrame: vi.fn((id) => frames.delete(id)),
    createCanvas: vi.fn((offscreen) => {
      if (offscreen) return null
      const canvas = fakeGlCanvas(options)
      canvases.push(canvas)
      return canvas
    }),
    dpr: vi.fn(() => options.dpr ?? 1),
    reducedMotion: vi.fn((onChange) => {
      motion.add(onChange)
      return { matches: () => reduced, stop: () => motion.delete(onChange) }
    }),
    measureSize: vi.fn((el) => ({ width: el.clientWidth, height: el.clientHeight })),
    observeSize: vi.fn((el, onResize) => {
      sizes.set(el, onResize)
      return () => sizes.delete(el)
    }),
    observeTheme: vi.fn((onChange) => {
      themes.add(onChange)
      return () => themes.delete(onChange)
    })
  }

  return {
    host,
    canvases,
    pending: () => frames.size,
    frame(now) {
      const queued = [...frames.values()]
      frames.clear()
      queued.forEach((callback) => callback(now))
    },
    flip(next = !reduced) {
      reduced = next
      motion.forEach((onChange) => onChange(next))
    },
    resizeTo(el, width, height) {
      sizes.get(el)?.({ width, height })
    },
    retheme() {
      themes.forEach((onChange) => onChange())
    },
    watching: () => ({ motion: motion.size, sizes: sizes.size, themes: themes.size })
  }
}

export function sweepEvent(type, at, animationName = 'finish-sweep') {
  const event = new Event(type, { bubbles: true })
  event.animationName = animationName
  Object.defineProperty(event, 'timeStamp', { value: at })

  return event
}

export function sizedCanvas(width = 100, height = 140) {
  const canvas = document.createElement('canvas')
  Object.defineProperty(canvas, 'clientWidth', { value: width })
  Object.defineProperty(canvas, 'clientHeight', { value: height })
  return canvas
}

export function surfaceInput(finish = 'plain', extra = {}) {
  const count = { plain: 1, foil: 2, holo: 3 }[finish]
  const lights = Array.from({ length: count }, () => sizedCanvas())

  return {
    finish,
    root: document.createElement('div'),
    canvases: { base: sizedCanvas(), lights },
    ...extra
  }
}
