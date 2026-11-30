import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import '@/styles/main.css'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'
import { finishEnginePlugin } from '@/components/ui-kit/finish-layer'

const engine = finishEnginePlugin({ live: 0, resident: 0 })

const wrappers = []

function mountLayer(props) {
  const wrapper = mount(UiFinishLayer, {
    props,
    attrs: { style: 'width:120px;height:160px;display:block' },
    global: { plugins: [engine] },
    attachTo: document.body
  })
  wrappers.push(wrapper)

  return wrapper
}

function layerStyle(wrapper, name) {
  return getComputedStyle(wrapper.get(`[data-testid="ui-finish-layer__${name}"]`).element)
}

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('UiFinishLayer css fallback', () => {
  test('rests the sheen off the right edge by the spec travel', () => {
    const sheen = layerStyle(mountLayer({ finish: 'foil' }), 'sheen')

    expect(sheen.transform).toBe('matrix(1, 0, 0, 1, 162, 0)')
    expect(sheen.animationName).toBe('none')
  })

  test('sweeps the sheen with the spec duration and ease', () => {
    const sheen = layerStyle(mountLayer({ finish: 'plain', sweep: true }), 'sheen')

    expect(sheen.animationName).toBe('finish-sweep')
    expect(sheen.animationDuration).toBe('1.1s')
    expect(sheen.animationTimingFunction).toBe('cubic-bezier(0.45, 0, 0.25, 1)')
  })

  test('runs exactly one sweep animation per face', () => {
    const wrapper = mountLayer({ finish: 'holo', sweep: true })
    const root = wrapper.get('[data-testid="ui-finish-layer"]').element
    const animations = root.getAnimations({ subtree: true })

    expect(
      animations.filter((animation) => animation.animationName === 'finish-sweep')
    ).toHaveLength(1)
  })

  test('glides and hue-shifts the holo face', () => {
    const wrapper = mountLayer({ finish: 'holo' })

    expect(layerStyle(wrapper, 'glide').animationName).toBe('finish-glide')
    expect(layerStyle(wrapper, 'hue-shift').animationName).toBe('finish-hue-shift')
    expect(layerStyle(wrapper, 'overlay').mixBlendMode).toBe('overlay')
  })
})
