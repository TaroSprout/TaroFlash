import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createApp, defineComponent, h, ref, shallowRef } from 'vue'

const geometry = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue')
  return shallowRef(null)
})

vi.mock('@/layout-context', async (importOriginal) => ({
  ...(await importOriginal()),
  useDockGeometry: () => ({ geometry })
}))

import { useDockedPlacement } from '@/overlay/placement/docked'

const GEOMETRY = {
  side_dock_pad: 10,
  popover_gap_beside: 6,
  bottom_dock_edge: 8,
  bottom_dock_height: 60,
  popover_gap_above: 12
}

const BESIDE = 16
const ABOVE = 80

let apps = []

function place({ side = 'left', anchor, active = true } = {}) {
  const floating = shallowRef(null)
  const side_ref = ref(side)
  const anchor_ref = shallowRef(anchor)
  const is_active = ref(active)
  const result = {}

  const Probe = defineComponent({
    setup() {
      Object.assign(
        result,
        useDockedPlacement(
          () => ({
            kind: 'docked',
            anchor: () => anchor_ref.value,
            side: () => (side_ref.value === 'none' ? undefined : side_ref.value)
          }),
          floating,
          () => is_active.value
        )
      )
      return () =>
        h('div', {
          'data-testid': 'floating',
          ref: (el) => (floating.value = el),
          style: { ...result.style.value, width: '100px', height: '40px' }
        })
    }
  })

  const app = createApp(Probe)
  const root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  apps.push({ app, root })

  return { result, side_ref, anchor_ref, is_active, floating }
}

function anchorAt(left, top, { width = 80, height = 30 } = {}) {
  const el = document.createElement('button')
  el.style.cssText = `position: fixed; left: ${left}px; top: ${top}px; width: ${width}px; height: ${height}px;`
  document.body.appendChild(el)
  return el
}

const rectOf = (floating) => floating.value.getBoundingClientRect()

beforeEach(() => {
  geometry.value = GEOMETRY
})

afterEach(() => {
  for (const { app, root } of apps) {
    app.unmount()
    root.remove()
  }
  apps = []
  document.body.innerHTML = ''
})

describe('useDockedPlacement left side', () => {
  test('stands its right edge the dock pad plus beside gap left of the anchor', async () => {
    const { floating } = place({ anchor: anchorAt(500, 300) })
    await flushPromises()

    expect(rectOf(floating).right).toBeCloseTo(500 - BESIDE, 0)
  })

  test('bottom-aligns to the anchor', async () => {
    const { floating } = place({ anchor: anchorAt(500, 300) })
    await flushPromises()

    expect(rectOf(floating).bottom).toBeCloseTo(330, 0)
  })

  test('keeps 24px from the top screen edge when the anchor sits near the top', async () => {
    const { floating } = place({ anchor: anchorAt(500, 0, { height: 20 }) })
    await flushPromises()

    expect(rectOf(floating).top).toBeCloseTo(24, 0)
  })

  test('keeps 24px from the bottom screen edge when the anchor sits past it', async () => {
    const { floating } = place({ anchor: anchorAt(500, window.innerHeight + 200) })
    await flushPromises()

    expect(rectOf(floating).bottom).toBeCloseTo(window.innerHeight - 24, 0)
  })

  test('reports its side and writes no bottom offset', async () => {
    const { result, floating } = place({ anchor: anchorAt(500, 300) })
    await flushPromises()

    expect(result.side.value).toBe('left')
    expect(floating.value.style.bottom).toBe('')
    expect(floating.value.style.getPropertyValue('--screen-fit-reserve')).toBe('')
  })
})

describe('useDockedPlacement above side', () => {
  test('right-aligns to the anchor with no beside offset', async () => {
    const { floating } = place({ side: 'above', anchor: anchorAt(260, 400) })
    await flushPromises()

    expect(rectOf(floating).right).toBeCloseTo(340, 0)
  })

  test('rests its bottom the dock clearance above the viewport foot', async () => {
    const { floating } = place({ side: 'above', anchor: anchorAt(260, 400) })
    await flushPromises()

    expect(floating.value.style.bottom).toBe(`${ABOVE}px`)
    expect(rectOf(floating).bottom).toBeCloseTo(window.innerHeight - ABOVE, 0)
  })

  test('reserves the same clearance from the screen-fit height', async () => {
    const { floating } = place({ side: 'above', anchor: anchorAt(260, 400) })
    await flushPromises()

    expect(floating.value.style.getPropertyValue('--screen-fit-reserve')).toBe(`${ABOVE}px`)
  })

  test('keeps 24px from the left screen edge when the anchor sits near it', async () => {
    const { floating } = place({ side: 'above', anchor: anchorAt(0, 400) })
    await flushPromises()

    expect(rectOf(floating).left).toBeCloseTo(24, 0)
  })

  test('keeps 24px from the right screen edge when the anchor sits past it', async () => {
    const { floating } = place({ side: 'above', anchor: anchorAt(window.innerWidth + 400, 400) })
    await flushPromises()

    expect(rectOf(floating).right).toBeCloseTo(window.innerWidth - 24, 0)
  })
})

describe('useDockedPlacement over side', () => {
  test('lands its top-right corner on the anchor top-right corner', async () => {
    const { floating } = place({ side: 'over', anchor: anchorAt(500, 300) })
    await flushPromises()

    expect(rectOf(floating).top).toBeCloseTo(300, 0)
    expect(rectOf(floating).right).toBeCloseTo(580, 0)
  })

  test('is not nudged off the anchor right edge when the anchor hugs the screen edge', async () => {
    const anchor = anchorAt(window.innerWidth - 80, 300)
    const { floating } = place({ side: 'over', anchor })
    await flushPromises()

    expect(rectOf(floating).right).toBeCloseTo(window.innerWidth, 0)
  })

  test('is not shifted vertically by the screen edge padding near the top', async () => {
    const { floating } = place({ side: 'over', anchor: anchorAt(500, 0) })
    await flushPromises()

    expect(rectOf(floating).top).toBeCloseTo(0, 0)
  })

  test('reports its side and writes no bottom offset', async () => {
    const { result, floating } = place({ side: 'over', anchor: anchorAt(500, 300) })
    await flushPromises()

    expect(result.side.value).toBe('over')
    expect(floating.value.style.bottom).toBe('')
  })
})

describe('useDockedPlacement clearance', () => {
  test('follows a geometry change', async () => {
    const { floating } = place({ side: 'above', anchor: anchorAt(260, 400) })
    await flushPromises()

    geometry.value = { ...GEOMETRY, bottom_dock_height: 100 }
    await flushPromises()

    expect(floating.value.style.bottom).toBe('120px')
  })

  test('falls back to no clearance before geometry is measured', async () => {
    geometry.value = null
    const { floating } = place({ side: 'above', anchor: anchorAt(260, 400) })
    await flushPromises()

    expect(floating.value.style.bottom).toBe('0px')
  })
})

describe('useDockedPlacement side and activity', () => {
  test('flips from left to above in place', async () => {
    const { floating, side_ref } = place({ anchor: anchorAt(300, 300) })
    await flushPromises()

    side_ref.value = 'above'
    await flushPromises()

    expect(floating.value.style.bottom).toBe(`${ABOVE}px`)
    expect(rectOf(floating).right).toBeCloseTo(380, 0)
  })

  test('an undefined side never positions against the anchor', async () => {
    const { result, floating } = place({ side: 'none', anchor: anchorAt(500, 300) })
    let placed = false
    void result.placed().then(() => (placed = true))
    await flushPromises()

    expect(result.side.value).toBeUndefined()
    expect(rectOf(floating).right).not.toBeCloseTo(500 - BESIDE, 0)
    expect(placed).toBe(false)
  })

  test('placed resolves once the layer is positioned', async () => {
    const { result } = place({ anchor: anchorAt(500, 300) })
    let placed = false

    void result.placed().then(() => (placed = true))
    await flushPromises()

    expect(placed).toBe(true)
  })

  test('placed stays pending while the placement is inactive', async () => {
    const { result } = place({ anchor: anchorAt(500, 300), active: false })
    let placed = false

    void result.placed().then(() => (placed = true))
    await flushPromises()

    expect(placed).toBe(false)
  })

  test('placed resolves straight away once already positioned', async () => {
    const { result } = place({ anchor: anchorAt(500, 300) })
    await flushPromises()

    await expect(result.placed()).resolves.toBeUndefined()
  })

  test('placed settles after the anchor appears late', async () => {
    const { result, anchor_ref } = place({ anchor: undefined })
    let placed = false
    void result.placed().then(() => (placed = true))
    await flushPromises()
    expect(placed).toBe(false)

    anchor_ref.value = anchorAt(500, 300)
    await flushPromises()

    expect(placed).toBe(true)
  })
})
