import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mountInHost } from '@tests/helpers/mount-in-host'
import { h } from 'vue'
import SidebarLayout from '@/components/layout-kit/sidebar-layout.vue'
import { computedStyleOf } from '@tests/helpers/computed-style'
import { slotStub } from '@tests/helpers/slot-stub'

let host
let wrapper

function mountLayout(content_width) {
  ;({ wrapper, host } = mountInHost(SidebarLayout, {
    host_style: `width: ${content_width}px`,
    host_data: { layoutMode: 'side-dock', column: 'content' },
    slots: {
      sidebar: slotStub('sidebar-content'),
      main: slotStub('main-content')
    }
  }))
}

afterEach(() => {
  wrapper?.unmount()
  host?.remove()
  wrapper = undefined
  host = undefined
})

describe('SidebarLayout (components/layout-kit/sidebar-layout.vue)', () => {
  test('renders the sidebar slot inside the sidebar and the main slot inside main', () => {
    mountLayout(600)
    const sidebar = wrapper.find('[data-testid="sidebar-layout__sidebar"]')
    const main = wrapper.find('[data-testid="sidebar-layout__main"]')
    expect(sidebar.find('[data-testid="sidebar-content"]').exists()).toBe(true)
    expect(main.find('[data-testid="main-content"]').exists()).toBe(true)
    expect(sidebar.find('[data-testid="main-content"]').exists()).toBe(false)
  })

  test('stacks the sidebar over main one pixel below content-msm', () => {
    mountLayout(719)
    const style = computedStyleOf(wrapper, 'sidebar-layout')
    const unit = parseFloat(style.getPropertyValue('--spacing'))
    expect(style.display).toBe('flex')
    expect(style.flexDirection).toBe('column')
    expect(parseFloat(style.rowGap)).toBe(unit * 10)
    expect(computedStyleOf(wrapper, 'sidebar-layout__sidebar').position).not.toBe('sticky')
  })

  test('splits into a 260px sidebar column and a main column at content-msm', () => {
    mountLayout(720)
    const style = computedStyleOf(wrapper, 'sidebar-layout')
    const unit = parseFloat(style.getPropertyValue('--spacing'))
    expect(style.display).toBe('grid')
    expect(parseFloat(style.columnGap)).toBe(unit * 6)
    const columns = style.gridTemplateColumns.split(' ')
    expect(columns).toHaveLength(2)
    expect(columns[0]).toBe('260px')
    const sidebar = wrapper.find('[data-testid="sidebar-layout__sidebar"]').element
    const main = wrapper.find('[data-testid="sidebar-layout__main"]').element
    expect(sidebar.getBoundingClientRect().width).toBe(260)
    expect(main.getBoundingClientRect().left).toBeGreaterThan(sidebar.getBoundingClientRect().right)
  })

  test('sticks the sidebar at content-msm', () => {
    mountLayout(720)
    expect(computedStyleOf(wrapper, 'sidebar-layout__sidebar').position).toBe('sticky')
  })

  test('promotes the sticky sidebar to its own compositor layer at content-msm', () => {
    mountLayout(720)
    const transform = computedStyleOf(wrapper, 'sidebar-layout__sidebar').transform
    expect(transform).not.toBe('none')
    expect(transform).toMatch(/^matrix/)
  })

  test('leaves the stacked sidebar untransformed one pixel below content-msm', () => {
    mountLayout(719)
    expect(computedStyleOf(wrapper, 'sidebar-layout__sidebar').transform).toBe('none')
  })
})
