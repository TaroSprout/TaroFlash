import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { page } from 'vite-plus/test/browser/context'
import '@/styles/main.css'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: vi.fn(),
  emitHoverSfx: vi.fn()
}))

vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: vi.fn(() => ({ value: false }))
}))

import DropdownMenu from '@/components/ui-kit/dropdown-button/menu.vue'

let wrapper

const MANY_OPTIONS = Array.from({ length: 60 }, (_, index) => ({
  value: index,
  label: `Option ${index}`
}))

function mountMenu(options) {
  wrapper = mount(DropdownMenu, { props: { options, size: 'md' }, attachTo: document.body })

  return wrapper.get('[data-testid="dropdown-button__menu"]').element
}

afterEach(async () => {
  wrapper?.unmount()
  wrapper = undefined
  await page.viewport(414, 896)
})

describe('DropdownMenu — height cap', () => {
  test('never grows taller than the viewport minus 48px', async () => {
    await page.viewport(600, 500)
    const menu = mountMenu(MANY_OPTIONS)

    expect(menu.getBoundingClientRect().height).toBe(window.innerHeight - 48)
    expect(getComputedStyle(menu).overflowY).toBe('auto')
  })

  test('keeps every row at its full height and scrolls the overflow', async () => {
    await page.viewport(600, 500)
    const menu = mountMenu(MANY_OPTIONS)
    const rows = Array.from(menu.querySelectorAll('[data-testid="dropdown-button__option"]'))
    const overflows = menu.scrollHeight > menu.clientHeight
    const row_heights = rows.map((row) => row.getBoundingClientRect().height)
    wrapper.unmount()
    const natural_row = mountMenu(MANY_OPTIONS.slice(0, 2)).querySelector(
      '[data-testid="dropdown-button__option"]'
    )
    const natural_height = natural_row.getBoundingClientRect().height

    expect(overflows).toBe(true)
    expect(natural_height).toBeGreaterThan(0)
    expect(rows).toHaveLength(MANY_OPTIONS.length)
    expect(row_heights).toEqual(rows.map(() => natural_height))
  })

  test('a short list sizes to its content, under the cap', async () => {
    await page.viewport(600, 900)
    const menu = mountMenu(MANY_OPTIONS.slice(0, 2))

    expect(menu.getBoundingClientRect().height).toBeLessThan(window.innerHeight - 48)
    expect(menu.scrollHeight).toBe(menu.clientHeight)
  })
})
