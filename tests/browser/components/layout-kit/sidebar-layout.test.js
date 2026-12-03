import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { attachHost } from '@tests/helpers/mount-in-host'
import { slotStub } from '@tests/helpers/slot-stub'
import { SidebarLayout } from '@tests/support/components/layout-kit/sidebar-layout/sidebar-layout'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

let host
let layout

function layoutOptions(content_width) {
  host = attachHost({
    host_style: `width: ${content_width}px`,
    host_data: { layoutMode: 'side-dock', column: 'content' }
  })

  return {
    attachTo: host,
    slots: {
      sidebar: slotStub('sidebar-content'),
      main: slotStub('main-content')
    }
  }
}

afterEach(() => {
  layout?.unmount()
  host?.remove()
  layout = undefined
  host = undefined
})

describe('SidebarLayout (components/layout-kit/sidebar-layout.vue)', () => {
  test('renders the sidebar slot inside the sidebar and the main slot inside main', () => {
    layout = SidebarLayout.mount(layoutOptions(600))
    const sidebar = layout.sidebar
    const main = layout.main
    expect(SlotProbe.in(sidebar, 'sidebar-content').root.exists()).toBe(true)
    expect(SlotProbe.in(main, 'main-content').root.exists()).toBe(true)
    expect(SlotProbe.in(sidebar, 'main-content').root.exists()).toBe(false)
  })

  test('stacks the sidebar over main one pixel below content-msm', () => {
    layout = SidebarLayout.mount(layoutOptions(719))
    const style = getComputedStyle(layout.root.element)
    const unit = parseFloat(style.getPropertyValue('--spacing'))
    expect(style.display).toBe('flex')
    expect(style.flexDirection).toBe('column')
    expect(parseFloat(style.rowGap)).toBe(unit * 10)
    expect(getComputedStyle(layout.sidebar.element).position).not.toBe('sticky')
  })

  test('splits into a 260px sidebar column and a main column at content-msm', () => {
    layout = SidebarLayout.mount(layoutOptions(720))
    const style = getComputedStyle(layout.root.element)
    const unit = parseFloat(style.getPropertyValue('--spacing'))
    expect(style.display).toBe('grid')
    expect(parseFloat(style.columnGap)).toBe(unit * 6)
    const columns = style.gridTemplateColumns.split(' ')
    expect(columns).toHaveLength(2)
    expect(columns[0]).toBe('260px')
    const sidebar = layout.sidebar.element
    const main = layout.main.element
    expect(sidebar.getBoundingClientRect().width).toBe(260)
    expect(main.getBoundingClientRect().left).toBeGreaterThan(sidebar.getBoundingClientRect().right)
  })

  test('sticks the sidebar at content-msm', () => {
    layout = SidebarLayout.mount(layoutOptions(720))
    expect(getComputedStyle(layout.sidebar.element).position).toBe('sticky')
  })

  test('promotes the sticky sidebar to its own compositor layer at content-msm', () => {
    layout = SidebarLayout.mount(layoutOptions(720))
    const transform = getComputedStyle(layout.sidebar.element).transform
    expect(transform).not.toBe('none')
    expect(transform).toMatch(/^matrix/)
  })

  test('leaves the stacked sidebar untransformed one pixel below content-msm', () => {
    layout = SidebarLayout.mount(layoutOptions(719))
    expect(getComputedStyle(layout.sidebar.element).transform).toBe('none')
  })
})
