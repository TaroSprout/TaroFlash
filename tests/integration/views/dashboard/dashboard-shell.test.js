import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser/context'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { createLayoutContext } from '@/layout-context/context'
import AppFrame from '@/layout-context/app-frame.vue'
import DashboardShell from '@/views/dashboard/dashboard-shell.vue'

let wrapper
let host
let report

afterEach(async () => {
  wrapper?.unmount()
  wrapper = undefined
  host?.remove()
  host = undefined
  await page.viewport(414, 896)
})

async function mountShellInFrame(width, viewport_width = width) {
  await page.viewport(viewport_width, 900)
  createLayoutContext({
    start: (on_measure) => {
      report = on_measure
    },
    stop: () => {}
  })
  wrapper = mount(AppFrame, {
    attachTo: document.body,
    slots: {
      default: () =>
        h(DashboardShell, null, {
          right: () => h('div', { 'data-testid': 'bleed-row', class: 'lane-bleed' })
        })
    }
  })
  report({ width, insets: { top: 0, right: 0, bottom: 0, left: 0 } })
  await nextTick()
  return {
    content: wrapper.find('[data-testid="app-frame__content"]').element,
    shell: wrapper.find('[data-testid="dashboard-shell"]').element,
    row: wrapper.find('[data-testid="bleed-row"]').element
  }
}

function mountShell(slots) {
  return mount(DashboardShell, { slots })
}

describe('DashboardShell (views/dashboard/dashboard-shell.vue)', () => {
  test('renders the left slot content inside the left column', () => {
    wrapper = mountShell({ left: () => h('div', { 'data-testid': 'left-content' }) })
    const left_column = wrapper.find('[data-testid="dashboard-shell__left-column"]')
    expect(left_column.find('[data-testid="left-content"]').exists()).toBe(true)
  })

  test('renders the right slot content inside the right column', () => {
    wrapper = mountShell({ right: () => h('div', { 'data-testid': 'right-content' }) })
    const right_column = wrapper.find('[data-testid="dashboard-shell__right-column"]')
    expect(right_column.find('[data-testid="right-content"]').exists()).toBe(true)
  })

  test('left slot content does not leak into the right column', () => {
    wrapper = mountShell({ left: () => h('div', { 'data-testid': 'left-content' }) })
    const right_column = wrapper.find('[data-testid="dashboard-shell__right-column"]')
    expect(right_column.find('[data-testid="left-content"]').exists()).toBe(false)
  })

  test('adds no side padding of its own, leaving the edges to the frame', () => {
    host = document.createElement('div')
    host.style.setProperty('--content-padding', '23px')
    document.body.appendChild(host)
    wrapper = mount(DashboardShell, { attachTo: host })

    const style = getComputedStyle(wrapper.find('[data-testid="dashboard-shell"]').element)

    expect(style.paddingLeft).toBe('0px')
    expect(style.paddingRight).toBe('0px')
  })

  test('side-dock below the desktop width: the right margin is 0 and the right edge meets the content end', async () => {
    const { content, shell } = await mountShellInFrame(1100)
    const content_end =
      content.getBoundingClientRect().right - parseFloat(getComputedStyle(content).paddingRight)

    expect(getComputedStyle(shell).marginRight).toBe('0px')
    expect(shell.getBoundingClientRect().right).toBeCloseTo(content_end, 1)
  })

  test('side-dock below the desktop width: a lane-bleed row reaches the window right edge', async () => {
    const { row } = await mountShellInFrame(1100)

    expect(row.getBoundingClientRect().right).toBeCloseTo(document.documentElement.clientWidth, 1)
  })

  test('bottom-dock keeps the shell centred by auto margins under its width cap', async () => {
    const { shell } = await mountShellInFrame(400, 1100)
    const style = getComputedStyle(shell)

    expect(parseFloat(style.marginLeft)).toBeGreaterThan(0)
    expect(style.marginLeft).toBe(style.marginRight)
  })
})
