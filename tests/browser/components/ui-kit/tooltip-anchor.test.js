import { describe, test, expect, beforeEach } from 'vite-plus/test'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'

const GAP = 8

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve))
}

function measureGap() {
  const trigger = SlotProbe.in(null, 'anchor-trigger', { from_body: true }).root.element
  const tooltip = Tooltip.shown().root.element

  return trigger.getBoundingClientRect().top - tooltip.getBoundingClientRect().bottom
}

describe('UiTooltip — moving anchor', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    mountOverlayLayers()
  })

  test('the tooltip keeps its offset from an anchor that moves while it shows', async () => {
    const container = document.createElement('div')
    container.dataset.testid = 'anchor-container'
    container.style.cssText = 'position: fixed; top: 200px; left: 200px;'
    document.body.appendChild(container)

    const wrapper = Tooltip.mount({
      props: { text: 'hello', gap: GAP, visible: true },
      slots: { default: '<span data-testid="anchor-trigger">trigger</span>' },
      attachTo: container
    })

    await expect.poll(() => measureGap()).toBeCloseTo(GAP, 0)
    const trigger = SlotProbe.in(null, 'anchor-trigger', { from_body: true }).root.element
    const start_top = trigger.getBoundingClientRect().top

    for (let step = 1; step <= 5; step++) {
      container.style.top = `${200 + step * 40}px`
      await nextFrame()
    }

    expect(trigger.getBoundingClientRect().top).toBe(start_top + 200)
    await expect.poll(() => measureGap()).toBeCloseTo(GAP, 0)
    wrapper.unmount()
    container.remove()
  })
})
