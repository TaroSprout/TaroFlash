import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import '@/styles/main.css'
import UiFinishLayer from '@/components/ui-kit/finish-layer/index.vue'
import { browserHost, finishEnginePlugin } from '@/components/ui-kit/finish-layer'
import { SWEEP_ANIMATION } from '@/utils/finish/timing'

const engine = finishEnginePlugin({ live: 4, resident: 24, host: browserHost() })

const TOKENS = [
  '--finish-base: rgb(240, 200, 120)',
  '--finish-spark: rgb(255, 255, 255)',
  '--finish-highlight: rgb(250, 240, 200)',
  '--finish-sheen-0: rgb(200, 80, 80)',
  '--finish-sheen-1: rgb(80, 200, 80)',
  '--finish-sheen-2: rgb(80, 80, 200)',
  '--finish-sheen-3: rgb(200, 200, 80)'
].join(';')

const wrappers = []

function mountLayer(props) {
  const wrapper = mount(UiFinishLayer, {
    props: { finish: 'plain', ...props },
    attrs: { style: `width:120px;height:160px;display:block;${TOKENS}` },
    global: { plugins: [engine] },
    attachTo: document.body
  })
  wrappers.push(wrapper)

  return wrapper
}

function layerRoot(wrapper) {
  return wrapper.get('[data-testid="ui-finish-layer"]').element
}

function recordAnimations(root) {
  const events = []
  const record = (event) => events.push({ type: event.type, name: event.animationName })
  root.addEventListener('animationstart', record)
  root.addEventListener('animationcancel', record)

  return events
}

function sweepsRunning(root) {
  const animations = root.getAnimations({ subtree: true })

  return animations.filter((animation) => animation.animationName === SWEEP_ANIMATION)
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve))
}

async function frames(count) {
  for (let i = 0; i < count; i++) await nextFrame()
}

afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
})

describe('UiFinishLayer sweep clock in webgl mode', () => {
  test('runs under no-preference reduced motion', () => {
    expect(matchMedia('(prefers-reduced-motion: no-preference)').matches).toBe(true)
  })

  test('fires the sweep animation once the sweep flips on', async () => {
    const wrapper = mountLayer({ sweep: false })
    const root = layerRoot(wrapper)
    const events = recordAnimations(root)
    await frames(2)

    await wrapper.setProps({ sweep: true })
    await frames(3)

    expect(root.dataset.render).toBe('webgl')
    expect(events).toEqual([{ type: 'animationstart', name: SWEEP_ANIMATION }])
    expect(sweepsRunning(root)).toHaveLength(1)
  })

  test('cancels mid-sweep and fires again on a false to true flip', async () => {
    const wrapper = mountLayer({ sweep: true })
    const root = layerRoot(wrapper)
    const events = recordAnimations(root)
    await frames(3)

    await wrapper.setProps({ sweep: false })
    await frames(2)
    await wrapper.setProps({ sweep: true })
    await frames(3)

    expect(root.dataset.render).toBe('webgl')
    expect(events).toEqual([
      { type: 'animationstart', name: SWEEP_ANIMATION },
      { type: 'animationcancel', name: SWEEP_ANIMATION },
      { type: 'animationstart', name: SWEEP_ANIMATION }
    ])
  })
})
