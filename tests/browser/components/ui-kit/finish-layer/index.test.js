import { describe, test, expect, afterEach } from 'vite-plus/test'
import '@/styles/main.css'
import { FinishLayerIndex } from '@tests/support/components/ui-kit/finish-layer/finish-layer'
import { browserHost, finishEnginePlugin } from '@/components/ui-kit/finish-layer'

const engine = finishEnginePlugin({
  live: 4,
  resident: 24,
  host: { ...browserHost(), reducedMotion: () => ({ matches: () => true, stop: () => {} }) }
})

const TOKENS = [
  '--finish-base: rgb(240, 200, 120)',
  '--finish-spark: rgb(255, 255, 255)',
  '--finish-highlight: rgb(250, 240, 200)',
  '--finish-sheen-0: rgb(200, 80, 80)',
  '--finish-sheen-1: rgb(80, 200, 80)',
  '--finish-sheen-2: rgb(80, 80, 200)',
  '--finish-sheen-3: rgb(200, 200, 80)',
  '--finish-iris-0: rgb(255, 120, 120)',
  '--finish-iris-1: rgb(120, 255, 120)',
  '--finish-iris-2: rgb(120, 120, 255)',
  '--finish-iris-3: rgb(255, 255, 120)',
  '--finish-iris-4: rgb(120, 255, 255)'
].join(';')

const wrappers = []

function mountLayer(finish) {
  const wrapper = FinishLayerIndex.mount({
    props: { finish },
    attrs: { style: `width:120px;height:160px;display:block;${TOKENS}` },
    slots: { default: '<p>face</p>' },
    global: { plugins: [engine] },
    attachTo: document.body
  })
  wrappers.push(wrapper)

  return wrapper
}

function canvasesOf(wrapper) {
  const base = wrapper.base.element
  const lights = wrapper.lights

  return [base, ...lights.map((light) => light.element)]
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve))
}

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('UiFinishLayer in a real WebGL context', () => {
  test.each(['plain', 'foil', 'holo'])(
    'sizes every %s canvas to client size × dpr',
    async (finish) => {
      const wrapper = mountLayer(finish)
      const dpr = Math.min(window.devicePixelRatio, 2)

      await nextFrame()
      await nextFrame()

      expect(wrapper.attr('data-render')).toBe('webgl')
      canvasesOf(wrapper).forEach((canvas) => expect(canvas.width).toBe(Math.round(120 * dpr)))
    }
  )

  test('frees every canvas on unmount', async () => {
    const wrapper = mountLayer('foil')
    await nextFrame()
    await nextFrame()
    const canvases = canvasesOf(wrapper)

    wrappers.splice(0).forEach((mounted) => mounted.unmount())

    canvases.forEach((canvas) => expect(canvas.width).toBe(0))
  })
})
