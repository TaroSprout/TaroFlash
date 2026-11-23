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
          right: () => h('div', { 'data-testid': 'bleed-row', class: 'edge-bleed' })
        })
    }
  })
  report({ width, insets: { top: 0, right: 0, bottom: 0, left: 0 } })
  await nextTick()
  return {
    column: wrapper.find('[data-testid="app-frame__column"]').element,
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

  test('side-dock with a single column wider than the shell cap: the shell fills the content area', async () => {
    const { column, shell } = await mountShellInFrame(1120)
    const column_style = getComputedStyle(column)
    const column_box = column.getBoundingClientRect()
    const content_start = column_box.left + parseFloat(column_style.paddingLeft)
    const content_end = column_box.right - parseFloat(column_style.paddingRight)
    const shell_box = shell.getBoundingClientRect()

    expect(content_end - content_start).toBeGreaterThan(916)
    expect(content_end - content_start).toBeLessThan(1024)
    expect(shell_box.left).toBeCloseTo(content_start, 1)
    expect(shell_box.right).toBeCloseTo(content_end, 1)
    expect(getComputedStyle(shell).marginRight).toBe('0px')
  })

  test('side-dock below content-msm: an edge-bleed row spans the full window width', async () => {
    const { row } = await mountShellInFrame(600)
    const box = row.getBoundingClientRect()

    expect(box.left).toBeCloseTo(0, 1)
    expect(box.right).toBeCloseTo(document.documentElement.clientWidth, 1)
  })

  test('at content-msm the right column zeroes the start bleed and keeps the end bleed', async () => {
    const { row } = await mountShellInFrame(900)
    const style = getComputedStyle(row)

    expect(style.marginLeft).toBe('0px')
    expect(style.paddingLeft).toBe('0px')
    expect(style.marginRight).toBe('-135px')
  })

  test('bottom-dock at content-msm drops the auto margins and fills the column', async () => {
    const { column, shell } = await mountShellInFrame(400, 1000)
    const style = getComputedStyle(shell)
    const column_style = getComputedStyle(column)
    const content_width =
      column.getBoundingClientRect().width -
      parseFloat(column_style.paddingLeft) -
      parseFloat(column_style.paddingRight)

    expect(style.marginLeft).toBe('0px')
    expect(style.marginRight).toBe('0px')
    expect(shell.getBoundingClientRect().width).toBeCloseTo(content_width, 1)
  })
})
