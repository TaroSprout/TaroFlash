import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { DashboardTipCardSkeleton } from '@tests/support/views/dashboard/sections/tip-card/skeleton/skeleton.js'
import { attachHost } from '@tests/helpers/mount-in-host'

let wrapper
let host

function mountInContent(content_width) {
  host = attachHost({
    host_style: `width: ${content_width}px; padding-top: 100px`,
    host_data: { layoutMode: 'side-dock', column: 'content' }
  })
  wrapper = DashboardTipCardSkeleton.mount({ attachTo: host })
}

function mountSkeleton() {
  mountInContent(720)
  return wrapper
}

afterEach(() => {
  wrapper?.unmount()
  host?.remove()
  host = undefined
  wrapper = undefined
})

describe('DashboardTipCardSkeleton', () => {
  test('is hidden one pixel below content-msm', () => {
    mountInContent(719)
    expect(getComputedStyle(wrapper.frame.element).display).toBe('none')
  })

  test('is shown as a flex column at content-msm', () => {
    mountInContent(720)
    const style = getComputedStyle(wrapper.frame.element)
    expect(style.display).toBe('flex')
    expect(style.flexDirection).toBe('column')
  })

  test('renders the root with data-testid="dashboard-tip-card-skeleton"', () => {
    mountSkeleton()
    expect(wrapper.card.root.exists()).toBe(true)
  })

  test('the root is a shimmer host that clips its own overflow', () => {
    mountSkeleton()
    const card = wrapper.card.root.element
    expect(getComputedStyle(card).overflow).toBe('hidden')
  })

  test('both text bars carry the diagonal-stripe mask', () => {
    mountSkeleton()
    const bars = wrapper.text_bars
    expect(bars).toHaveLength(2)
    for (const bar of bars) {
      expect(getComputedStyle(bar.element, '::before').content).toBe('""')
    }
  })

  // ── the tape overhangs the shimmer-clipping card ──────────────

  test('the tape is not a DOM descendant of the shimmer-clipping card', () => {
    mountSkeleton()
    const nested = wrapper.card.tape
    expect(nested.exists()).toBe(false)
    expect(wrapper.tape.exists()).toBe(true)
  })

  test('the tape geometrically overhangs above the card and is actually painted there', () => {
    mountSkeleton()
    const card_rect = wrapper.card.root.element.getBoundingClientRect()
    const tape_rect = wrapper.tape.element.getBoundingClientRect()

    expect(tape_rect.top).toBeLessThan(card_rect.top)

    // The tape is rotated (rotate-3), so its silhouette doesn't fill its own
    // axis-aligned bounding box — sample a strip of points in the overhang
    // zone (above the card's top edge) rather than a single fixed corner.
    const overhang_y = card_rect.top - 4
    let painted = null
    for (let x = tape_rect.left; x <= tape_rect.right; x += 4) {
      const hit = document.elementFromPoint(x, overhang_y)
      if (hit && wrapper.tape.element.contains(hit)) {
        painted = hit
        break
      }
    }
    expect(painted).toBeTruthy()
  })

  // ── the tape is distinguishable from the card it overhangs onto ─
  // Both share the same `bg-skeleton` role, so the tape's own stripe overlay
  // is what makes it visually distinct from the plain card underneath — not
  // a difference in the base fill colour.

  test('the tape carries its own diagonal-stripe mask, distinguishing it from the plain card underneath', () => {
    mountSkeleton()
    const tape = wrapper.tape.element
    const card = wrapper.card.root.element

    expect(getComputedStyle(tape, '::before').content).toBe('""')
    expect(getComputedStyle(card, '::before').content).toBe('none')
  })

  test('the tape mask fill resolves to a colour different from the tape’s own base fill', () => {
    mountSkeleton()
    const tape = wrapper.tape.element
    const base_color = getComputedStyle(tape).backgroundColor
    const mask_color = getComputedStyle(tape, '::before').backgroundColor

    expect(mask_color).not.toBe(base_color)
  })
})
