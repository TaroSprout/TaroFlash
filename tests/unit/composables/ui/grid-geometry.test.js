import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { nextTick, ref } from 'vue'

const { measureColumnMock, width_state } = vi.hoisted(() => ({
  measureColumnMock: vi.fn(),
  width_state: { width: null }
}))

vi.mock('@/layout-context', () => ({ measureColumn: measureColumnMock }))

import { useGridGeometry, gridReorderGeometry } from '@/composables/ui/grid-geometry'

let els = []

function grid({ columns = '100px 100px 100px', gap = '10px', row_gap = '6px' } = {}) {
  const el = document.createElement('div')
  el.style.gridTemplateColumns = columns
  el.style.columnGap = gap
  el.style.rowGap = row_gap
  document.body.appendChild(el)
  els.push(el)
  return el
}

beforeEach(() => {
  width_state.width = ref(500)
  measureColumnMock.mockReset().mockImplementation(() => width_state.width)
})

afterEach(() => {
  els.forEach((el) => el.remove())
  els = []
})

describe('useGridGeometry', () => {
  test('derives the column count from the computed grid-template-columns', () => {
    const geo = useGridGeometry(grid())

    expect(geo.columns.value).toBe(3)
  })

  test('reads cell width and the column and row gaps', () => {
    const geo = useGridGeometry(grid())

    expect(geo.cell_width.value).toBe(100)
    expect(geo.column_gap.value).toBe(10)
    expect(geo.row_gap.value).toBe(6)
    expect(geo.column_pitch.value).toBe(110)
  })

  test('row pitch is the track width at the cell aspect plus the row gap', () => {
    const geo = useGridGeometry(grid())

    expect(geo.row_pitch.value).toBeCloseTo(120.2857, 4)
  })

  test('row pitch ignores the height of the first child', () => {
    const el = grid()
    const first = document.createElement('div')
    first.style.height = '140px'
    el.appendChild(first)
    const geo = useGridGeometry(el)

    el.style.gridTemplateColumns = '80px 80px'
    first.style.height = '300px'
    geo.measure()

    expect(geo.row_pitch.value).toBeCloseTo(97.4286, 4)
  })

  test('is measured once the grid has been read', () => {
    const geo = useGridGeometry(grid())

    expect(geo.measured.value).toBe(true)
  })

  test('stays unmeasured while there is no grid element', () => {
    const geo = useGridGeometry(() => null)

    expect(geo.measured.value).toBe(false)
    expect(geo.columns.value).toBe(1)
  })

  test('keeps the previous values when grid-template-columns is none', () => {
    const el = grid()
    const geo = useGridGeometry(el)

    el.style.gridTemplateColumns = 'none'
    geo.measure()

    expect(geo.columns.value).toBe(3)
    expect(geo.cell_width.value).toBe(100)
  })

  test('keeps the previous values when the tracks do not resolve to pixels (hidden grid)', () => {
    const el = grid()
    const geo = useGridGeometry(el)

    el.style.gridTemplateColumns = 'auto auto'
    geo.measure()

    expect(geo.columns.value).toBe(3)
    expect(geo.cell_width.value).toBe(100)
  })

  test('re-measures when the observed column width changes', async () => {
    const el = grid()
    const geo = useGridGeometry(el)

    el.style.gridTemplateColumns = '80px 80px'
    width_state.width.value = 300
    await nextTick()

    expect(geo.columns.value).toBe(2)
    expect(geo.cell_width.value).toBe(80)
  })

  test('fires onMeasure after each successful measure', () => {
    const onMeasure = vi.fn()
    const geo = useGridGeometry(grid(), { onMeasure })
    onMeasure.mockClear()

    geo.measure()

    expect(onMeasure).toHaveBeenCalledOnce()
  })

  test('does not fire onMeasure when the measure is skipped', () => {
    const el = grid()
    const onMeasure = vi.fn()
    const geo = useGridGeometry(el, { onMeasure })
    onMeasure.mockClear()

    el.style.gridTemplateColumns = 'none'
    geo.measure()

    expect(onMeasure).not.toHaveBeenCalled()
  })

  test('observes the grid element through measureColumn', () => {
    const el = ref(grid())
    useGridGeometry(el)

    expect(measureColumnMock).toHaveBeenCalledOnce()
    expect(measureColumnMock.mock.calls[0][0].value).toBe(el.value)
  })
})

describe('gridReorderGeometry', () => {
  const geometry = () =>
    gridReorderGeometry({ columns: ref(3), column_pitch: ref(110), row_pitch: ref(146) })

  test('idealIndex stays put with no drag distance', () => {
    expect(geometry().idealIndex(4, 0, 0)).toBe(4)
  })

  test('idealIndex moves a column per column pitch dragged', () => {
    expect(geometry().idealIndex(3, 110, 0)).toBe(4)
  })

  test('idealIndex clamps to the first column at the left edge', () => {
    expect(geometry().idealIndex(4, -1000, 0)).toBe(3)
  })

  test('idealIndex clamps to the last column at the right edge', () => {
    expect(geometry().idealIndex(4, 1000, 0)).toBe(5)
  })

  test('idealIndex moves a row per row pitch dragged', () => {
    expect(geometry().idealIndex(1, 0, 146)).toBe(4)
    expect(geometry().idealIndex(4, 0, -146)).toBe(1)
  })

  test('position places an index by its column and row', () => {
    expect(geometry().position(4)).toEqual({ x: 110, y: 146 })
  })

  test('position wraps to the next row after the last column', () => {
    expect(geometry().position(2)).toEqual({ x: 220, y: 0 })
    expect(geometry().position(3)).toEqual({ x: 0, y: 146 })
  })
})
