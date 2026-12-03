import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { attachHost } from '@tests/helpers/mount-in-host'
import { DeckGridSkeleton } from '@tests/support/views/dashboard/sections/deck-grid/skeleton/skeleton.js'
import { CardGridSkeleton } from '@tests/support/views/deck/sections/card-grid/skeleton/skeleton.js'

let host
let wrapper

function mountSkeleton(SkeletonSection, layout_mode) {
  host = attachHost({
    host_style: 'width: 600px; --content-padding: 28px',
    host_data: { layoutMode: layout_mode, column: 'content' }
  })
  wrapper = SkeletonSection.mount({ attachTo: host })
}

afterEach(() => {
  wrapper?.unmount()
  host?.remove()
  wrapper = undefined
  host = undefined
})

describe('dashboard DeckGridSkeleton layout', () => {
  test('uses the default card-grid column gap and 8 spacing units between rows', () => {
    mountSkeleton(DeckGridSkeleton, 'bottom-dock')
    const grid = getComputedStyle(wrapper.root.element)
    const unit = parseFloat(grid.getPropertyValue('--spacing'))
    const root_gap = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--card-grid-gap-x')
    )
    expect(parseFloat(grid.columnGap)).toBe(root_gap)
    expect(parseFloat(grid.rowGap)).toBe(unit * 8)
  })

  test('column gap matches the deck view card grid', () => {
    mountSkeleton(DeckGridSkeleton, 'bottom-dock')
    const dashboard_gap = getComputedStyle(wrapper.root.element).columnGap
    wrapper.unmount()
    host.remove()
    mountSkeleton(CardGridSkeleton, 'bottom-dock')
    const deck_gap = getComputedStyle(wrapper.grid.element).columnGap
    expect(dashboard_gap).toBe(deck_gap)
  })

  test('side-dock extends the grid one content padding past the right edge', () => {
    mountSkeleton(DeckGridSkeleton, 'side-dock')
    const grid = wrapper.root.element
    const style = getComputedStyle(grid)
    const padding = parseFloat(style.getPropertyValue('--content-padding'))
    expect(grid.getBoundingClientRect().width).toBe(host.getBoundingClientRect().width + padding)
    expect(parseFloat(style.marginRight)).toBe(-padding)
  })

  test('bottom-dock keeps the grid within the content width', () => {
    mountSkeleton(DeckGridSkeleton, 'bottom-dock')
    const grid = wrapper.root.element
    expect(grid.getBoundingClientRect().width).toBe(host.getBoundingClientRect().width)
    expect(getComputedStyle(grid).marginRight).toBe('0px')
  })
})
