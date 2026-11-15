import { describe, test, expect, beforeEach, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import UiScrollBar from '@/components/ui-kit/scroll-bar.vue'
import '@/styles/main.css'

// ── Helpers ───────────────────────────────────────────────────────────────────

let _activeWrappers = []

let _activeHosts = []

afterEach(() => {
  for (const w of _activeWrappers) w.unmount()
  _activeWrappers = []
  for (const h of _activeHosts) h.remove()
  _activeHosts = []
})

async function waitForUpdate() {
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await new Promise((resolve) => requestAnimationFrame(resolve))
}

// Consumers give the bar a real fixed height via CSS — give it one here so the
// track/thumb geometry math has something to work with.
function mountScrollBar(props = {}, { trackHeight = 100, layout_mode = 'desktop' } = {}) {
  let attachTo = document.body
  if (layout_mode) {
    attachTo = document.createElement('div')
    attachTo.setAttribute('data-layout-mode', layout_mode)
    document.body.appendChild(attachTo)
    _activeHosts.push(attachTo)
  }
  const wrapper = mount(UiScrollBar, {
    attachTo,
    props: { progress: 0, visible_fraction: 0.25, ...props },
    attrs: { style: `height: ${trackHeight}px` }
  })
  _activeWrappers.push(wrapper)
  return wrapper
}

function track(wrapper) {
  return wrapper.find('[data-testid="ui-kit-scroll-bar"]')
}

function thumb(wrapper) {
  return wrapper.find('[data-testid="ui-kit-scroll-bar__thumb"]')
}

function thumbHeightPx(wrapper) {
  return Number.parseFloat(
    thumb(wrapper)
      .attributes('style')
      .match(/height:\s*(\d+)/)[1]
  )
}

/** Real pointer capture requires an actual hardware pointer down — stub it out for synthetic events. */
function stubPointerCapture(el) {
  el.setPointerCapture = () => {}
  el.hasPointerCapture = () => true
  el.releasePointerCapture = () => {}
}

// ── Thumb geometry ──────────────────────────────────────────────────────────────

describe('UiScrollBar — thumb geometry', () => {
  test('sizes the thumb proportionally to visible_fraction', async () => {
    const wrapper = mountScrollBar({ visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()

    expect(thumbHeightPx(wrapper)).toBe(50)
  })

  test('floors the thumb height at 24px even for a tiny visible_fraction', async () => {
    const wrapper = mountScrollBar({ visible_fraction: 0.01 }, { trackHeight: 100 })
    await waitForUpdate()

    expect(thumbHeightPx(wrapper)).toBe(24)
  })

  test('positions the thumb per progress within the track', async () => {
    const wrapper = mountScrollBar({ progress: 1, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()

    // travel = 100 - 50 = 50; progress=1 → translateY(50px)
    expect(thumb(wrapper).attributes('style')).toContain('translateY(50px)')
  })
})

// ── Drag interaction ────────────────────────────────────────────

describe('UiScrollBar — drag moves scroll 1:1 and clamps at both ends', () => {
  test('dragging the thumb down emits a drag progress matching the pixel delta over the travel', async () => {
    const wrapper = mountScrollBar({ progress: 0, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()
    const thumbEl = thumb(wrapper).element
    stubPointerCapture(thumbEl)

    // travel = 100 - 50 = 50px; a 25px drag should read back as progress 0.5
    thumbEl.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 0, pointerId: 1, bubbles: true })
    )
    thumbEl.dispatchEvent(
      new PointerEvent('pointermove', { clientY: 25, pointerId: 1, bubbles: true })
    )
    await waitForUpdate()

    expect(wrapper.emitted('drag')).toBeTruthy()
    const [progress] = wrapper.emitted('drag').at(-1)
    expect(progress).toBeCloseTo(0.5, 5)
  })

  test('dragging past the top clamps the emitted progress to 0', async () => {
    const wrapper = mountScrollBar({ progress: 0.5, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()
    const thumbEl = thumb(wrapper).element
    stubPointerCapture(thumbEl)

    thumbEl.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 100, pointerId: 1, bubbles: true })
    )
    thumbEl.dispatchEvent(
      new PointerEvent('pointermove', { clientY: -1000, pointerId: 1, bubbles: true })
    )
    await waitForUpdate()

    const [progress] = wrapper.emitted('drag').at(-1)
    expect(progress).toBe(0)
  })

  test('dragging past the bottom clamps the emitted progress to 1', async () => {
    const wrapper = mountScrollBar({ progress: 0.5, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()
    const thumbEl = thumb(wrapper).element
    stubPointerCapture(thumbEl)

    thumbEl.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 100, pointerId: 1, bubbles: true })
    )
    thumbEl.dispatchEvent(
      new PointerEvent('pointermove', { clientY: 1000, pointerId: 1, bubbles: true })
    )
    await waitForUpdate()

    const [progress] = wrapper.emitted('drag').at(-1)
    expect(progress).toBe(1)
  })
})

// ── Cleanup releases pointer capture ────────────────────────────

describe('UiScrollBar — pointercancel and unmount leave dragging false with capture released', () => {
  test('data-active flips true while dragging, false again on pointercancel', async () => {
    const wrapper = mountScrollBar({ progress: 0, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()
    const thumbEl = thumb(wrapper).element
    stubPointerCapture(thumbEl)

    thumbEl.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 0, pointerId: 1, bubbles: true })
    )
    await waitForUpdate()
    expect(thumb(wrapper).attributes('data-active')).toBe('true')

    thumbEl.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }))
    await waitForUpdate()

    expect(thumb(wrapper).attributes('data-active')).toBe('false')
  })

  test('pointercancel releases the captured pointer', async () => {
    const wrapper = mountScrollBar({ progress: 0, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()
    const thumbEl = thumb(wrapper).element
    stubPointerCapture(thumbEl)
    let released = false
    thumbEl.releasePointerCapture = () => (released = true)

    thumbEl.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 0, pointerId: 1, bubbles: true })
    )
    thumbEl.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }))
    await waitForUpdate()

    expect(released).toBe(true)
  })

  test('unmounting mid-drag does not throw and releases capture', async () => {
    const wrapper = mountScrollBar({ progress: 0, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()
    const thumbEl = thumb(wrapper).element
    stubPointerCapture(thumbEl)
    let released = false
    thumbEl.releasePointerCapture = () => (released = true)

    thumbEl.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 0, pointerId: 1, bubbles: true })
    )

    expect(() => wrapper.unmount()).not.toThrow()
    expect(released).toBe(true)
    _activeWrappers = _activeWrappers.filter((w) => w !== wrapper)
  })
})

// ── Visibility variant ──────────────────────────────────────────

describe('UiScrollBar — track visibility', () => {
  test.each(['side-dock', 'desktop'])(
    'is shown in the %s layout with a fine pointer',
    async (layout_mode) => {
      const wrapper = mountScrollBar({}, { layout_mode })
      await waitForUpdate()

      expect(getComputedStyle(track(wrapper).element).display).toBe('block')
    }
  )

  test('is hidden in the bottom-dock layout', async () => {
    const wrapper = mountScrollBar({}, { layout_mode: 'bottom-dock' })
    await waitForUpdate()

    expect(getComputedStyle(track(wrapper).element).display).toBe('none')
  })

  test('is hidden before any layout answer exists', async () => {
    const wrapper = mountScrollBar({}, { layout_mode: null })
    await waitForUpdate()

    expect(getComputedStyle(track(wrapper).element).display).toBe('none')
  })
})

// ── Track press ─────────────────────────────────────────────────

describe('UiScrollBar — track press centres the handle on the press point', () => {
  test('pressing the track emits a jump that centres the thumb on the press point', async () => {
    const wrapper = mountScrollBar({ progress: 0, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()

    const rect = track(wrapper).element.getBoundingClientRect()
    // thumb height = 50px; pressing the track's vertical midpoint should
    // centre the thumb there, i.e. offset = midpoint - thumbHeight/2.
    const press_y = rect.top + 50
    track(wrapper).element.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: press_y, bubbles: true })
    )

    expect(wrapper.emitted('jump')).toBeTruthy()
    const [progress] = wrapper.emitted('jump').at(-1)
    // travel = 100 - 50 = 50px; offset = (50 - 25) = 25 → progress 0.5
    expect(progress).toBeCloseTo(0.5, 5)
  })

  test('pressing directly on the thumb does not emit a jump', async () => {
    const wrapper = mountScrollBar({ progress: 0, visible_fraction: 0.5 }, { trackHeight: 100 })
    await waitForUpdate()
    stubPointerCapture(thumb(wrapper).element)

    thumb(wrapper).element.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 10, pointerId: 1, bubbles: true })
    )

    expect(wrapper.emitted('jump')).toBeFalsy()
  })
})
