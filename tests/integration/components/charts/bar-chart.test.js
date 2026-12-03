import { describe, test, expect } from 'vite-plus/test'
import { BarChart } from '@tests/support/components/charts/bar-chart/bar-chart.js'

function makeWrapper(bars, props = {}) {
  return BarChart.mount({ props: { bars, ...props }, shallow: true })
}

// ── Rendering ──────────────────────────────────────────────────────────────────

describe('UiBarChart — rendering', () => {
  test('renders root element', () => {
    const wrapper = makeWrapper([{ value: 5, label: 'Mon' }])

    expect(wrapper.root.exists()).toBe(true)
  })

  test('renders one bar element per entry', () => {
    const bars = [
      { value: 3, label: 'A' },
      { value: 7, label: 'B' },
      { value: 2, label: 'C' }
    ]
    const wrapper = makeWrapper(bars)

    expect(wrapper.bars).toHaveLength(3)
  })
})

// ── Labels ────────────────────────────────────────────────────────

describe('UiBarChart — labels', () => {
  test('bar label text is rendered for each bar', () => {
    const bars = [
      { value: 5, label: 'Mon' },
      { value: 3, label: 'Tue' }
    ]
    const wrapper = makeWrapper(bars)

    const text = wrapper.text()
    expect(text).toContain('Mon')
    expect(text).toContain('Tue')
  })

  test('bar value is displayed', () => {
    const wrapper = makeWrapper([{ value: 42, label: 'Count' }])

    expect(wrapper.text()).toContain('42')
  })
})

// ── Proportional heights ──────────────────────────────────────────

describe('UiBarChart — proportional heights', () => {
  test('tallest bar has height equal to trackHeight', () => {
    const bars = [
      { value: 10, label: 'max' },
      { value: 5, label: 'half' }
    ]
    const wrapper = makeWrapper(bars, { trackHeight: 100 })

    // The inner div (not the outer wrapper bar div) carries the height style
    const bar_divs = wrapper.bar_items

    // First bar is the max — should have height 100px
    const max_bar_inner = bar_divs[0].fill
    expect(max_bar_inner.attributes('style')).toContain('height: 100px')
  })

  test('bar with half the max value has half the height', () => {
    const bars = [
      { value: 10, label: 'max' },
      { value: 5, label: 'half' }
    ]
    const wrapper = makeWrapper(bars, { trackHeight: 100 })

    const bar_divs = wrapper.bar_items
    const half_bar_inner = bar_divs[1].fill
    expect(half_bar_inner.attributes('style')).toContain('height: 50px')
  })

  test('all zero values still render without divide-by-zero crash', () => {
    const bars = [{ value: 0, label: 'none' }]
    // max is coerced to 1 to avoid division by zero
    const wrapper = makeWrapper(bars, { trackHeight: 100 })

    expect(wrapper.bars).toHaveLength(1)
  })
})

// ── Label truncation (single-line) ────────────────────────────────

describe('UiBarChart — label is single-line (truncate)', () => {
  test('label element has truncate class (single-line, not wrapped)', () => {
    const wrapper = makeWrapper([{ value: 5, label: 'A very long label that could wrap' }])

    const bar = wrapper.bar_items[0]
    // The label span should carry the truncate Tailwind class
    const label_span = bar.labels.find((s) => s.text().includes('A very long'))
    expect(label_span?.classes()).toContain('truncate')
  })
})

// ── Empty bars array ───────────────────────────────────────────────────────────

describe('UiBarChart — empty bars array', () => {
  test('empty bars renders no bar elements', () => {
    const wrapper = makeWrapper([])

    expect(wrapper.bars).toHaveLength(0)
  })
})
