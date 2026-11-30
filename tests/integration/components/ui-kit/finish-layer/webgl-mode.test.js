import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'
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
  return mount(UiFinishLayer, {
    props: { finish: 'holo', ...props },
    slots: { default: '<p data-testid="content">face</p>' },
    global: { provide: { [FINISH_ENGINE]: engine.api } },
    attachTo: document.body
  })
}

function layerRoot(wrapper) {
  return wrapper.get('[data-testid="ui-finish-layer"]')
}

function lightCanvases(wrapper) {
  return wrapper.findAll('[data-testid="ui-finish-layer__light"]')
}

function stubRect(wrapper) {
  vi.spyOn(layerRoot(wrapper).element, 'getBoundingClientRect').mockReturnValue({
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
    const classes = lightCanvases(wrapper).map((canvas) => canvas.classes())

    expect(layerRoot(wrapper).attributes('data-render')).toBe('webgl')
    expect(classes).toHaveLength(3)
    expect(classes[0]).toContain('mix-blend-soft-light')
    expect(classes[1]).toContain('mix-blend-color')
    expect(classes[2]).toContain('mix-blend-screen')
    expect(wrapper.find('[data-testid="ui-finish-layer__sheen"]').exists()).toBe(false)
  })

  test('wears the paper tone while the lights draw the finish', () => {
    expect(layerRoot(mountLayer()).attributes('data-tone')).toBe('paper')
  })

  test('stacks base, content, then the light canvases', () => {
    const wrapper = mountLayer({ finish: 'plain' })
    const clip = wrapper.get('[data-testid="ui-finish-layer__clip"]').element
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
    const clock = wrapper.get('[data-testid="ui-finish-layer__sweep-clock"]')

    expect(layerRoot(wrapper).attributes('data-sweep')).toBe('true')
    expect(clock.classes()).toContain('finish-sweep')
    expect(clock.attributes('style')).toBeUndefined()
    expect(wrapper.findAll('.finish-sweep')).toHaveLength(1)
  })

  test('creates a surface over the rendered canvases', () => {
    const wrapper = mountLayer()
    const [input] = engine.inputs

    expect(engine.api.createSurface).toHaveBeenCalledTimes(1)
    expect(input.finish).toBe('holo')
    expect(input.root).toBe(layerRoot(wrapper).element)
    expect(input.canvases.base).toBe(wrapper.get('[data-testid="ui-finish-layer__base"]').element)
    expect(input.canvases.lights).toEqual(lightCanvases(wrapper).map((canvas) => canvas.element))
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

    await layerRoot(wrapper).trigger('pointermove', { clientX: 150, clientY: 150 })

    expect(engine.surface.point).toHaveBeenCalledWith(0.25, 0.25)
  })

  test('ignores the pointer when hover is off', async () => {
    const wrapper = mountLayer({ hover: false })

    await layerRoot(wrapper).trigger('pointermove', { clientX: 150, clientY: 150 })

    expect(engine.surface.point).not.toHaveBeenCalled()
  })

  test('releases the light when the pointer leaves', async () => {
    const wrapper = mountLayer()

    await layerRoot(wrapper).trigger('pointerleave')

    expect(engine.surface.release).toHaveBeenCalledTimes(1)
  })

  test('releases on a lifted finger but not a lifted mouse button', async () => {
    const wrapper = mountLayer()

    await layerRoot(wrapper).trigger('pointerup', { pointerType: 'mouse' })
    expect(engine.surface.release).not.toHaveBeenCalled()

    await layerRoot(wrapper).trigger('pointerup', { pointerType: 'touch' })
    expect(engine.surface.release).toHaveBeenCalledTimes(1)
  })

  test('falls back to css mode when no surface is granted', async () => {
    engine.surface = null
    const wrapper = mountLayer()
    await nextTick()

    expect(layerRoot(wrapper).attributes('data-render')).toBe('css')
    expect(lightCanvases(wrapper)).toHaveLength(0)
    expect(wrapper.find('[data-testid="ui-finish-layer__sheen"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="ui-finish-layer__sweep-clock"]').exists()).toBe(false)
    expect(wrapper.findAll('.finish-sweep')).toHaveLength(1)
    expect(layerRoot(wrapper).attributes('data-tone')).toBe('holo')
  })

  test('zeroes every canvas when no surface is granted', async () => {
    engine.surface = null
    const wrapper = mountLayer()
    await nextTick()

    const base = wrapper.get('[data-testid="ui-finish-layer__base"]').element
    expect(base.width).toBe(0)
    expect(base.height).toBe(0)
  })

  test('zeroes the light canvases before a fallback removes them', () => {
    const wrapper = mountLayer()
    const lights = lightCanvases(wrapper).map((light) => light.element)

    engine.inputs[0].onFallback()

    expect(lights.map((light) => [light.width, light.height])).toEqual(lights.map(() => [0, 0]))
  })

  test('zeroes every canvas on unmount', () => {
    const wrapper = mountLayer()
    const canvases = wrapper.findAll('canvas').map((canvas) => canvas.element)

    wrapper.unmount()

    expect(canvases.every((canvas) => canvas.width === 0 && canvas.height === 0)).toBe(true)
  })

  test('falls back and disposes when the engine reports the surface lost', async () => {
    const wrapper = mountLayer()
    const surface = engine.surface

    engine.inputs[0].onFallback()
    await nextTick()

    expect(surface.dispose).toHaveBeenCalled()
    expect(layerRoot(wrapper).attributes('data-render')).toBe('css')
  })

  test('falls back when the engine is disabled', async () => {
    const wrapper = mountLayer()

    engine.status_listeners.forEach((listener) => listener('disabled'))
    await nextTick()

    expect(engine.surface.dispose).toHaveBeenCalled()
    expect(layerRoot(wrapper).attributes('data-render')).toBe('css')
  })

  test('remounts the face with a fresh surface when the finish changes', async () => {
    const wrapper = mountLayer()
    const first = engine.surface
    const content = layerRoot(wrapper).element
    const calls = []
    first.dispose.mockImplementation(() => calls.push('dispose'))
    engine.api.createSurface.mockImplementation((input) => {
      calls.push('create')
      engine.inputs.push(input)
      return fakeSurface()
    })

    await wrapper.setProps({ finish: 'plain' })

    expect(calls).toEqual(['dispose', 'create'])
    expect(layerRoot(wrapper).element).not.toBe(content)
    expect(engine.inputs[1].finish).toBe('plain')
    expect(engine.inputs[1].canvases.lights).toHaveLength(1)
  })

  test('renders css mode when the engine is unavailable', () => {
    engine.available = false
    const wrapper = mountLayer()

    expect(layerRoot(wrapper).attributes('data-render')).toBe('css')
    expect(engine.api.createSurface).not.toHaveBeenCalled()
  })

  test('disposes the surface and stops listening on unmount', () => {
    const wrapper = mountLayer()

    wrapper.unmount()

    expect(engine.surface.dispose).toHaveBeenCalled()
    expect(engine.status_listeners).toHaveLength(0)
  })
})
