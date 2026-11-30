import { describe, test, expect, afterEach } from 'vite-plus/test'
import { browserHost } from '@/components/ui-kit/finish-layer'
import { FINISHES, createFinishEngine, finishPasses } from '@/utils/finish'
import { createRenderer } from '@/utils/finish/programs'

const PROGRAMS = Object.keys(FINISHES).flatMap((finish) =>
  finishPasses(finish).map((pass) => [finish, pass])
)

const TOKENS = {
  '--finish-base': 'rgb(240, 200, 120)',
  '--finish-spark': 'rgb(255, 255, 255)',
  '--finish-highlight': 'rgb(250, 240, 200)',
  '--finish-sheen-0': 'rgb(200, 80, 80)',
  '--finish-sheen-1': 'rgb(80, 200, 80)',
  '--finish-sheen-2': 'rgb(80, 80, 200)',
  '--finish-sheen-3': 'rgb(200, 200, 80)',
  '--finish-iris-0': 'rgb(255, 120, 120)',
  '--finish-iris-1': 'rgb(120, 255, 120)',
  '--finish-iris-2': 'rgb(120, 120, 255)',
  '--finish-iris-3': 'rgb(255, 255, 120)',
  '--finish-iris-4': 'rgb(120, 255, 255)'
}

function stillHost(overrides = {}) {
  const reducedMotion = () => ({ matches: () => true, stop: () => {} })

  return { ...browserHost(), reducedMotion, ...overrides }
}

function canvasHost(offscreen_ok) {
  return stillHost({
    createCanvas(offscreen) {
      if (offscreen) return offscreen_ok ? new OffscreenCanvas(1, 1) : null
      return document.createElement('canvas')
    }
  })
}

let engine = null

function startEngine(host = stillHost()) {
  engine = createFinishEngine({ host, live: 4, resident: 24 })
  return engine
}

const HOSTS = { 'bitmap transfer': canvasHost(true), '2d copy': canvasHost(false) }

function contextOf(kind) {
  const canvas = document.createElement('canvas')

  return canvas.getContext(kind)
}

function mountCard(finish) {
  const root = document.createElement('div')
  root.style.cssText = 'width:120px;height:160px;position:relative'
  for (const [name, value] of Object.entries(TOKENS)) root.style.setProperty(name, value)

  const canvas = () => {
    const element = document.createElement('canvas')
    element.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    root.appendChild(element)
    return element
  }
  const base = canvas()
  const lights = FINISHES[finish].lights.map(canvas)
  document.body.appendChild(root)

  return { finish, root, canvases: { base, lights } }
}

function centrePixel(canvas) {
  const probe = document.createElement('canvas')
  probe.width = canvas.width
  probe.height = canvas.height
  const context = probe.getContext('2d')
  context.drawImage(canvas, 0, 0)

  return context.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve))
}

afterEach(() => {
  engine?.destroy()
  engine = null
  document.body.replaceChildren()
})

describe.each(['webgl', 'webgl2'])('%s', (kind) => {
  test.each(PROGRAMS)('compiles and links %s:%s', (finish, pass) => {
    const gl = contextOf(kind)
    const renderer = createRenderer(gl)

    expect(renderer.compile(finish, pass)).toBe(true)

    renderer.dispose()
  })
})

describe('createSurface', () => {
  test.each(Object.keys(FINISHES))(
    'draws %s to every canvas at client size × dpr',
    async (finish) => {
      const input = mountCard(finish)
      const dpr = Math.min(window.devicePixelRatio, 2)

      const surface = startEngine().createSurface(input)
      await nextFrame()
      await nextFrame()

      const canvases = [input.canvases.base, ...input.canvases.lights]
      expect(surface).not.toBeNull()
      canvases.forEach((canvas) => expect(canvas.width).toBe(Math.round(120 * dpr)))
      surface.dispose()
    }
  )

  test.each(Object.entries(HOSTS))(
    'blits the base pass in the token colour via %s',
    async (_, host) => {
      const input = mountCard('plain')

      const surface = startEngine(host).createSurface(input)
      await nextFrame()
      await nextFrame()

      const [r, g, b, a] = centrePixel(input.canvases.base)
      expect(a).toBe(255)
      expect(Math.abs(r - 240)).toBeLessThan(16)
      expect(Math.abs(g - 200)).toBeLessThan(16)
      expect(Math.abs(b - 120)).toBeLessThan(16)
      surface.dispose()
    }
  )
})
