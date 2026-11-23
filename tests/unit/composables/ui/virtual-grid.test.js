import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'
import { useVirtualGrid } from '@/composables/ui/virtual-grid'
import { mountComposable } from '@tests/helpers/mount-composable'
import { pluck } from '@tests/helpers/pluck'

let app

function setup(overrides = {}) {
  const state = {
    count: ref(300),
    columns: ref(3),
    row_pitch: ref(100),
    measured: ref(true),
    scroll_margin: ref(0),
    pinned: ref(null),
    ...overrides
  }
  let result
  app = mountComposable(() => {
    result = useVirtualGrid({
      count: () => state.count.value,
      columns: state.columns,
      row_pitch: state.row_pitch,
      measured: state.measured,
      scroll_margin: state.scroll_margin,
      overscan: 1,
      pinned_index: () => state.pinned.value
    })
  })
  return { state, result }
}

function indexes(result) {
  return pluck(result.visible_items.value, 'index')
}

beforeEach(() => {
  window.scrollTo = vi.fn()
  Object.defineProperty(window, 'innerHeight', { value: 400, configurable: true })
  Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true })
})

afterEach(() => {
  app?.unmount()
  app = null
})

describe('useVirtualGrid', () => {
  test('renders only the rows inside the window plus overscan, a row of items at a time', async () => {
    const { result } = setup()
    await nextTick()

    expect(indexes(result)).toEqual(Array.from({ length: 15 }, (_, i) => i))
  })

  test('renders nothing until the geometry has been measured', async () => {
    const { result } = setup({ measured: ref(false) })
    await nextTick()

    expect(result.visible_items.value).toEqual([])
  })

  test('the last row only holds the remaining items', async () => {
    const { result } = setup({ count: ref(4) })
    await nextTick()

    expect(indexes(result)).toEqual([0, 1, 2, 3])
  })

  test('renders no items for an empty list', async () => {
    const { result } = setup({ count: ref(0) })
    await nextTick()

    expect(result.visible_items.value).toEqual([])
  })

  test('a pinned row that is the only rendered row stays attached', async () => {
    const { result } = setup({ count: ref(3), pinned: ref(1) })
    await nextTick()

    expect(indexes(result)).toEqual([0, 1, 2])
    expect(result.visible_items.value.every((item) => !item.detached)).toBe(true)
    expect(result.flow_first_row.value.index).toBe(0)
  })

  test('a detached last row holds only the remaining items', async () => {
    const { result } = setup({ count: ref(302), pinned: ref(301) })
    await nextTick()

    const detached = result.visible_items.value.filter((item) => item.detached)
    expect(pluck(detached, 'index')).toEqual([300, 301])
  })

  test('grid_offset is zero at the top of the page', async () => {
    const { result } = setup()
    await nextTick()

    expect(result.grid_offset.value).toBe(0)
  })

  test('grid_offset is the first rendered row start relative to the scroll margin once scrolled', async () => {
    const { result } = setup({ scroll_margin: ref(250) })
    await nextTick()

    window.scrollY = 1250
    window.dispatchEvent(new Event('scroll'))
    await nextTick()

    const first = result.flow_first_row.value
    expect(first.index).toBe(9)
    expect(result.grid_offset.value).toBe(900)
  })

  test('grid_offset is zero when there is nothing to render', async () => {
    const { result } = setup({ count: ref(0) })
    await nextTick()

    expect(result.grid_offset.value).toBe(0)
    expect(result.flow_first_row.value).toBeNull()
  })

  test('re-lays out the rows when the column count changes', async () => {
    const { state, result } = setup({ count: ref(30) })
    await nextTick()
    expect(indexes(result)).toEqual(Array.from({ length: 15 }, (_, i) => i))

    state.columns.value = 2
    await nextTick()

    expect(indexes(result)).toEqual(Array.from({ length: 10 }, (_, i) => i))
  })

  test('the virtualizer row count is the item count divided by the columns, rounded up', async () => {
    const { result } = setup({ count: ref(10) })
    await nextTick()

    expect(result.virtualizer.value.options.count).toBe(4)
  })

  test('the virtualizer row count is zero for an empty list', async () => {
    const { result } = setup({ count: ref(0) })
    await nextTick()

    expect(result.virtualizer.value.options.count).toBe(0)
  })

  test('items stay attached when no row is pinned', async () => {
    const { result } = setup()
    await nextTick()

    expect(result.visible_items.value.every((item) => !item.detached)).toBe(true)
  })

  test('a pinned row inside the window is not detached', async () => {
    const { result } = setup({ pinned: ref(4) })
    await nextTick()

    expect(result.visible_items.value.find((item) => item.index === 4).detached).toBe(false)
  })

  test('a pinned item scrolled out of the window keeps its row rendered, detached', async () => {
    const { result } = setup({ pinned: ref(150) })
    await nextTick()

    const pinned_items = result.visible_items.value.filter((item) => item.detached)
    expect(pinned_items.map((item) => item.index)).toEqual([150, 151, 152])
    expect(
      pluck(
        result.visible_items.value.filter((item) => !item.detached),
        'index'
      )
    ).toEqual(Array.from({ length: 15 }, (_, i) => i))
  })

  test('a detached row above the window is not used as the first flow row', async () => {
    const { result } = setup({ pinned: ref(0) })
    await nextTick()

    window.scrollY = 5000
    window.dispatchEvent(new Event('scroll'))
    await nextTick()

    const detached = result.visible_items.value.filter((item) => item.detached)
    expect(pluck(detached, 'index')).toEqual([0, 1, 2])
    expect(result.flow_first_row.value.index).toBe(49)
    expect(result.visible_items.value.find((item) => !item.detached).index).toBe(
      result.flow_first_row.value.index * 3
    )
  })

  test('releasing the pinned item drops the detached row', async () => {
    const { state, result } = setup({ pinned: ref(150) })
    await nextTick()
    expect(indexes(result)).toContain(150)

    state.pinned.value = null
    await nextTick()

    expect(indexes(result)).toEqual(Array.from({ length: 15 }, (_, i) => i))
  })
})
