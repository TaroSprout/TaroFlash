import '@/styles/main.css'

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, Teleport } from 'vue'
import { createLayoutContext } from '@/layout-context/context'
import OverlayFrameComponent from '@/layout-context/overlay-frame.vue'
import { OVERLAY_LAYERS, overlayTarget } from '@/layout-context/overlay-layers'
import { measurementOf } from '@tests/helpers/layout-measurement'
import { OverlayFrame } from '@tests/support/layout-context/overlay-frame/overlay-frame'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

let wrapper
let report
let source

async function mountFrame(width = 800, insets = {}) {
  createLayoutContext({
    start: (on_measure) => {
      report = on_measure
    },
    stop: () => {}
  })
  wrapper = OverlayFrame.mount({ attachTo: document.body })
  report(measurementOf(width, insets))
  await nextTick()
  return wrapper
}

function layer(name) {
  return wrapper.layer(name)
}

afterEach(() => {
  source?.unmount()
  source = undefined
  wrapper?.unmount()
  wrapper = undefined
})

describe('OverlayFrame', () => {
  test('renders the two layers in paint order: the stack, then the toasts above it', async () => {
    await mountFrame()

    const order = ['stack', 'toasts']
    const elements = order.map((name) => layer(name).element)

    elements.forEach((el, i) => {
      if (i === 0) return
      expect(elements[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING
      )
    })
    expect(wrapper.layers).toHaveLength(2)
  })

  test.each(OVERLAY_LAYERS)(
    'the overlayTarget selector for %s resolves to its layer',
    async (name) => {
      await mountFrame()

      expect(OverlayFrame.resolved(overlayTarget(name)).element).toBe(layer(name).element)
    }
  )

  test('a deferred teleport lands content in its layer', async () => {
    await mountFrame()
    const Source = defineComponent({
      setup() {
        return () =>
          h(Teleport, { defer: true, to: overlayTarget('toasts') }, [
            h('span', { 'data-testid': 'teleported' })
          ])
      }
    })

    source = mount(Source, { attachTo: document.body })
    await nextTick()

    expect(SlotProbe.in(layer('toasts'), 'teleported').exists).toBe(true)
    expect(SlotProbe.in(layer('stack'), 'teleported').exists).toBe(false)
  })

  test('a deferred teleport mounted before the frame still lands in its layer', async () => {
    const Source = defineComponent({
      setup() {
        return () =>
          h(Teleport, { defer: true, to: overlayTarget('stack') }, [
            h('span', { 'data-testid': 'teleported' })
          ])
      }
    })
    const Host = defineComponent({
      setup() {
        return () => [h(Source), h(OverlayFrameComponent)]
      }
    })
    createLayoutContext({
      start: (on_measure) => {
        report = on_measure
      },
      stop: () => {}
    })

    wrapper = OverlayFrame.mount_within(Host, { attachTo: document.body })
    report(measurementOf(800))
    await nextTick()

    expect(SlotProbe.in(layer('stack'), 'teleported').exists).toBe(true)
  })

  test('the stack layer inherits the frame dock clearance rather than resetting it', async () => {
    await mountFrame(300)

    const frame_clearance = getComputedStyle(wrapper.root.element)
      .getPropertyValue('--dock-clearance')
      .trim()
    const stack_clearance = getComputedStyle(layer('stack').element)
      .getPropertyValue('--dock-clearance')
      .trim()

    expect(frame_clearance).not.toBe('0px')
    expect(stack_clearance).toBe(frame_clearance)
  })

  function stackContentEnd() {
    const probe = document.createElement('div')
    probe.style.paddingRight = 'var(--content-end)'
    layer('stack').element.appendChild(probe)
    const value = parseFloat(getComputedStyle(probe).paddingRight)
    probe.remove()
    return value
  }

  test('the stack layer does not reserve the app dock lane, which sits beneath it', async () => {
    await mountFrame(800)

    expect(stackContentEnd()).toBe(28)
  })

  test('the stack layer still reserves an OS dock lane', async () => {
    await mountFrame(800, { right: 84 })

    expect(stackContentEnd()).toBe(84 + 28)
  })

  test('the toasts layer keeps its 16px gap beyond an OS dock lane width', async () => {
    await mountFrame(800, { right: 84 })

    expect(parseFloat(getComputedStyle(layer('toasts').element).paddingRight)).toBe(16 + 84)
  })

  test('the toasts layer keeps its base gap beside the app dock lane', async () => {
    await mountFrame(800)

    expect(parseFloat(getComputedStyle(layer('toasts').element).paddingRight)).toBe(16 + 107)
  })

  test('the toasts layer clears the app dock lane and the right inset together', async () => {
    await mountFrame(800, { right: 40 })

    expect(parseFloat(getComputedStyle(layer('toasts').element).paddingRight)).toBe(40 + 107)
  })

  test('the toasts layer keeps its base side padding when there is no dock lane', async () => {
    await mountFrame(300)

    expect(parseFloat(getComputedStyle(layer('toasts').element).paddingRight)).toBe(16)
  })

  test.each(['toasts'])('the %s layer keeps the frame dock clearance', async (name) => {
    await mountFrame(300)

    const frame_clearance = getComputedStyle(wrapper.root.element)
      .getPropertyValue('--dock-clearance')
      .trim()
    const clearance = getComputedStyle(layer(name).element)
      .getPropertyValue('--dock-clearance')
      .trim()

    expect(frame_clearance).not.toBe('0px')
    expect(frame_clearance).not.toBe('')
    expect(clearance).toBe(frame_clearance)
  })

  test('the frame itself does not catch pointer events', async () => {
    await mountFrame()

    const style = getComputedStyle(wrapper.root.element)

    expect(style.pointerEvents).toBe('none')
  })
})
