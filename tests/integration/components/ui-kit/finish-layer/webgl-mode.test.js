import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { nextTick } from 'vue'
import { FinishLayerIndex } from '@tests/support/components/ui-kit/finish-layer/finish-layer'
import { FINISH_ENGINE } from '@/components/ui-kit/finish-layer'
import { FINISHES } from '@/utils/finish'

const engine = {
  available: true,
  surface: null,
  status_listeners: [],
  inputs: [],
  api: null
}

function fakeSurface() {
  return {
    point: vi.fn(),
    release: vi.fn(),
    dispose: vi.fn()
  }
}

function fakeEngine() {
  return {
    available: () => engine.available,
    status: () => 'ready',
    onStatus: (listener) => {
      engine.status_listeners.push(listener)
      return () => engine.status_listeners.splice(engine.status_listeners.indexOf(listener), 1)
    },
    createSurface: vi.fn((input) => {
      engine.inputs.push(input)
      return engine.surface
    }),
    hold: vi.fn(() => () => {}),
    destroy: vi.fn()
  }
}

function mountLayer(props = {}) {
  return FinishLayerIndex.mount({
    props: { finish: 'holo', ...props },
    slots: { default: '<p data-testid="content">face</p>' },
    global: { provide: { [FINISH_ENGINE]: engine.api } },
    attachTo: document.body
  })
}

function stubRect(wrapper) {
  vi.spyOn(wrapper.root.element, 'getBoundingClientRect').mockReturnValue({
    left: 100,
    top: 50,
    width: 200,
    height: 400
  })
}

beforeEach(() => {
  engine.available = true
  engine.surface = fakeSurface()
  engine.status_listeners = []
  engine.inputs = []
  engine.api = fakeEngine()
})

describe('UiFinishLayer with WebGL', () => {
  test('renders webgl mode with one blended canvas per light pass', () => {
    const wrapper = mountLayer()
    const classes = wrapper.lights.map((canvas) => canvas.classes())

    expect(wrapper.root.attributes('data-render')).toBe('webgl')
    expect(classes).toHaveLength(3)
    expect(classes[0]).toContain('mix-blend-soft-light')
    expect(classes[1]).toContain('mix-blend-color')
    expect(classes[2]).toContain('mix-blend-screen')
    expect(wrapper.sheen.exists()).toBe(false)
  })

  test('wears the paper tone while the lights draw the finish', () => {
    expect(mountLayer().root.attributes('data-tone')).toBe('paper')
  })

  test('stacks base, content, then the light canvases', () => {
    const wrapper = mountLayer({ finish: 'plain' })
    const clip = wrapper.clip.element
    const order = [...clip.children].map((child) => child.dataset.testid)

    expect(order).toEqual([
      'ui-finish-layer__base',
      'ui-finish-layer__content',
      'ui-finish-layer__light',
      'ui-finish-layer__sweep-clock'
    ])
  })

  test('runs the sweep clock on an empty layer bound to the sweep prop', () => {
    const wrapper = mountLayer({ sweep: true })
    const clock = wrapper.sweep_clock

    expect(wrapper.root.attributes('data-sweep')).toBe('true')
    expect(clock.classes()).toContain('finish-sweep')
    expect(clock.attributes('style')).toBeUndefined()
    expect(wrapper.sweeps).toHaveLength(1)
  })

  test('creates a surface over the rendered canvases', () => {
    const wrapper = mountLayer()
    const [input] = engine.inputs

    expect(engine.api.createSurface).toHaveBeenCalledTimes(1)
    expect(input.finish).toBe('holo')
    expect(input.root).toBe(wrapper.root.element)
    expect(input.canvases.base).toBe(wrapper.base.element)
    expect(input.canvases.lights).toEqual(wrapper.lights.map((canvas) => canvas.element))
  })

  test('hands the engine each light canvas in its finish pass order, not ref order', () => {
    mountLayer()
    const [input] = engine.inputs
    const passes = FINISHES.holo.lights.map(({ pass }) => pass)

    expect(input.canvases.lights.map((canvas) => canvas.dataset.pass)).toEqual(passes)
  })

  test('moves the light to the pointer in local coordinates', async () => {
    const wrapper = mountLayer()
    stubRect(wrapper)

    await wrapper.root.trigger('pointermove', { clientX: 150, clientY: 150 })

    expect(engine.surface.point).toHaveBeenCalledWith(0.25, 0.25)
  })

  test('ignores the pointer when hover is off', async () => {
    const wrapper = mountLayer({ hover: false })

    await wrapper.root.trigger('pointermove', { clientX: 150, clientY: 150 })

    expect(engine.surface.point).not.toHaveBeenCalled()
  })

  test('releases the light when the pointer leaves', async () => {
    const wrapper = mountLayer()

    await wrapper.root.trigger('pointerleave')

    expect(engine.surface.release).toHaveBeenCalledTimes(1)
  })

  test('releases on a lifted finger but not a lifted mouse button', async () => {
    const wrapper = mountLayer()

    await wrapper.root.trigger('pointerup', { pointerType: 'mouse' })
    expect(engine.surface.release).not.toHaveBeenCalled()

    await wrapper.root.trigger('pointerup', { pointerType: 'touch' })
    expect(engine.surface.release).toHaveBeenCalledTimes(1)
  })

  test('falls back to css mode when no surface is granted', async () => {
    engine.surface = null
    const wrapper = mountLayer()
    await nextTick()

    expect(wrapper.root.attributes('data-render')).toBe('css')
    expect(wrapper.lights).toHaveLength(0)
    expect(wrapper.sheen.exists()).toBe(true)
    expect(wrapper.sweep_clock.exists()).toBe(false)
    expect(wrapper.sweeps).toHaveLength(1)
    expect(wrapper.root.attributes('data-tone')).toBe('holo')
  })

  test('zeroes every canvas when no surface is granted', async () => {
    engine.surface = null
    const wrapper = mountLayer()
    await nextTick()

    const base = wrapper.base.element
    expect(base.width).toBe(0)
    expect(base.height).toBe(0)
  })

  test('zeroes the light canvases before a fallback removes them', () => {
    const wrapper = mountLayer()
    const lights = wrapper.lights.map((light) => light.element)

    engine.inputs[0].onFallback()

    expect(lights.map((light) => [light.width, light.height])).toEqual(lights.map(() => [0, 0]))
  })

  test('zeroes every canvas on unmount', () => {
    const wrapper = mountLayer()
    const canvases = wrapper.canvases.map((canvas) => canvas.element)

    wrapper.unmount()

    expect(canvases.every((canvas) => canvas.width === 0 && canvas.height === 0)).toBe(true)
  })

  test('falls back and disposes when the engine reports the surface lost', async () => {
    const wrapper = mountLayer()
    const surface = engine.surface

    engine.inputs[0].onFallback()
    await nextTick()

    expect(surface.dispose).toHaveBeenCalled()
    expect(wrapper.root.attributes('data-render')).toBe('css')
  })

  test('falls back when the engine is disabled', async () => {
    const wrapper = mountLayer()

    engine.status_listeners.forEach((listener) => listener('disabled'))
    await nextTick()

    expect(engine.surface.dispose).toHaveBeenCalled()
    expect(wrapper.root.attributes('data-render')).toBe('css')
  })

  test('remounts the face with a fresh surface when the finish changes', async () => {
    const wrapper = mountLayer()
    const first = engine.surface
    const content = wrapper.root.element
    const calls = []
    first.dispose.mockImplementation(() => calls.push('dispose'))
    engine.api.createSurface.mockImplementation((input) => {
      calls.push('create')
      engine.inputs.push(input)
      return fakeSurface()
    })

    await wrapper.setProps({ finish: 'plain' })

    expect(calls).toEqual(['dispose', 'create'])
    expect(wrapper.root.element).not.toBe(content)
    expect(engine.inputs[1].finish).toBe('plain')
    expect(engine.inputs[1].canvases.lights).toHaveLength(1)
  })

  test('renders css mode when the engine is unavailable', () => {
    engine.available = false
    const wrapper = mountLayer()

    expect(wrapper.root.attributes('data-render')).toBe('css')
    expect(engine.api.createSurface).not.toHaveBeenCalled()
  })

  test('disposes the surface and stops listening on unmount', () => {
    const wrapper = mountLayer()

    wrapper.unmount()

    expect(engine.surface.dispose).toHaveBeenCalled()
    expect(engine.status_listeners).toHaveLength(0)
  })
})
