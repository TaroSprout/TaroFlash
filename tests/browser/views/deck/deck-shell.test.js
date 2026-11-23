import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import DeckShell from '@/views/deck/deck-shell.vue'
import { computedStyleOf } from '@tests/helpers/computed-style'

let host
let wrapper

function mountShell(layout_mode, content_width = 600) {
  host = document.createElement('div')
  host.dataset.layoutMode = layout_mode
  host.dataset.column = 'content'
  host.style.width = `${content_width}px`
  document.body.appendChild(host)
  wrapper = mount(DeckShell, {
    attachTo: host,
    slots: {
      hero: () => h('div', { 'data-testid': 'hero-content' }),
      main: () => h('div', { 'data-testid': 'main-content' })
    }
  })
  return computedStyleOf(wrapper, 'deck-shell')
}

afterEach(() => {
  wrapper?.unmount()
  host?.remove()
  wrapper = undefined
  host = undefined
})

describe('DeckShell layout (views/deck/deck-shell.vue)', () => {
  test.each(['side-dock', 'bottom-dock'])('%s stacks hero over main, centred', (layout_mode) => {
    const style = mountShell(layout_mode)
    expect(style.flexDirection).toBe('column')
    expect(style.alignItems).toBe('center')
  })

  test.each(['side-dock', 'bottom-dock'])(
    '%s puts 10 spacing units between hero and grid',
    (layout_mode) => {
      const style = mountShell(layout_mode)
      const unit = parseFloat(style.getPropertyValue('--spacing'))
      expect(parseFloat(style.rowGap)).toBe(unit * 10)
    }
  )

  test.each(['side-dock', 'bottom-dock', 'desktop'])(
    '%s lays hero beside main, top-aligned, with a 15-unit gap at content-mxl',
    (layout_mode) => {
      const style = mountShell(layout_mode, 1024)
      expect(style.flexDirection).toBe('row')
      expect(style.alignItems).toBe('flex-start')
      const unit = parseFloat(style.getPropertyValue('--spacing'))
      expect(parseFloat(style.columnGap)).toBe(unit * 15)
    }
  )

  test.each(['side-dock', 'bottom-dock', 'desktop'])(
    '%s stays stacked and centred just below content-mxl',
    (layout_mode) => {
      const style = mountShell(layout_mode, 1023)
      expect(style.flexDirection).toBe('column')
      expect(style.alignItems).toBe('center')
    }
  )
})
