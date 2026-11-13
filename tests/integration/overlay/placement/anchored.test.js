import { describe, test, expect, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { useAnchoredFrame, useAnchoredPlacement } from '@/overlay/placement/anchored'

let apps = []
let host

const FrameReader = defineComponent({
  setup() {
    frame_seen = useAnchoredFrame()
    return () => null
  }
})

let frame_seen

function place(options, { active = true } = {}) {
  const floating = ref(null)
  const is_active = ref(active)
  const result = {}

  const Probe = defineComponent({
    setup() {
      Object.assign(
        result,
        useAnchoredPlacement(
          () => options.value,
          floating,
          () => is_active.value
        )
      )
      return () =>
        h(
          'div',
          {
            'data-testid': 'floating',
            ref: (el) => (floating.value = el),
            style: { ...result.style.value, position: 'fixed', width: '100px', height: '40px' }
          },
          h(FrameReader)
        )
    }
  })

  const app = createApp(Probe)
  frame_seen = undefined
  const root = document.createElement('div')
  document.body.appendChild(root)
  app.mount(root)
  apps.push({ app, root })
  result.frame = frame_seen

  return { result, floating, is_active }
}

function anchorAt(left, top, parent = document.body) {
  const el = document.createElement('button')
  el.style.cssText = `position: fixed; left: ${left}px; top: ${top}px; width: 80px; height: 30px;`
  parent.appendChild(el)
  return el
}

afterEach(() => {
  for (const { app, root } of apps) {
    app.unmount()
    root.remove()
  }
  apps = []
  host?.remove()
  host = undefined
  document.body.innerHTML = ''
})

describe('useAnchoredPlacement palette', () => {
  test('reads the palette of the nearest ancestor carrying data-palette', () => {
    const scope = document.createElement('section')
    scope.dataset.palette = 'danger'
    document.body.appendChild(scope)
    const anchor = anchorAt(100, 100, scope)

    const { result } = place(ref({ anchor: () => anchor }))

    expect(result.frame.palette.value).toBe('danger')
  })

  test('is undefined when no ancestor sets a palette', () => {
    const anchor = anchorAt(100, 100)

    const { result } = place(ref({ anchor: () => anchor }))

    expect(result.frame.palette.value).toBeUndefined()
  })

  test('is undefined for a rect anchor, which has no ancestors', () => {
    const rect = new DOMRect(100, 100, 80, 30)

    const { result } = place(ref({ anchor: () => rect }))

    expect(result.frame.palette.value).toBeUndefined()
  })

  test('is undefined when the placement has no anchor yet', () => {
    const { result } = place(ref({ anchor: () => undefined }))

    expect(result.frame.palette.value).toBeUndefined()
  })
})

describe('useAnchoredPlacement origin', () => {
  test.each([
    ['top', 'center bottom'],
    ['bottom', 'center top'],
    ['left', 'right center'],
    ['right', 'left center']
  ])('a popover on the %s side grows from %s', async (side, origin) => {
    const anchor = anchorAt(300, 300)
    const { result } = place(ref({ anchor: () => anchor, side, fallback_placements: [side] }))
    await flushPromises()

    expect(result.frame.side.value).toBe(side)
    expect(result.style.value.transformOrigin).toBe(origin)
  })

  test('with an arrow measured, the origin runs from the arrow tip', async () => {
    const anchor = anchorAt(300, 300)
    const arrow = document.createElement('div')
    document.body.appendChild(arrow)
    const { result } = place(
      ref({ anchor: () => anchor, side: 'bottom', fallback_placements: ['bottom'] })
    )
    await flushPromises()

    result.frame.registerLook(() => ({
      arrow_el: arrow,
      arrow_reach: 6,
      arrow_size: 5,
      pop: false,
      fade_ms: 100
    }))
    await flushPromises()

    expect(result.style.value.transformOrigin).toMatch(/px -6px$/)
  })

  test('a side given as a function is read when positioning', async () => {
    const anchor = anchorAt(300, 300)
    const { result } = place(
      ref({ anchor: () => anchor, side: () => 'right', fallback_placements: ['right'] })
    )
    await flushPromises()

    expect(result.frame.side.value).toBe('right')
  })

  test('the default side is top', async () => {
    const anchor = anchorAt(300, 300)
    const { result } = place(ref({ anchor: () => anchor, fallback_placements: ['top'] }))
    await flushPromises()

    expect(result.frame.side.value).toBe('top')
  })
})

describe('useAnchoredPlacement hide', () => {
  test('stays visible while the anchor is on screen', async () => {
    const anchor = anchorAt(300, 300)
    const { result } = place(ref({ anchor: () => anchor }))
    await flushPromises()

    expect(result.style.value.visibility).toBeUndefined()
  })

  test('hides when the anchor scrolls out of its clipping container', async () => {
    host = document.createElement('div')
    host.style.cssText =
      'position: fixed; left: 50px; top: 50px; width: 200px; height: 100px; overflow: hidden;'
    document.body.appendChild(host)
    const anchor = document.createElement('button')
    anchor.style.cssText = 'position: absolute; left: 10px; top: 300px; width: 80px; height: 30px;'
    host.appendChild(anchor)

    const { result } = place(ref({ anchor: () => anchor }))
    await flushPromises()
    await nextTick()

    expect(result.style.value.visibility).toBe('hidden')
  })
})

describe('useAnchoredPlacement options', () => {
  test('match_reference_width stretches the floating element to the anchor width', async () => {
    const anchor = anchorAt(300, 300)
    anchor.style.width = '220px'
    const { floating } = place(ref({ anchor: () => anchor, match_reference_width: true }))
    await flushPromises()

    expect(floating.value.style.minWidth).toBe('220px')
  })

  test('fit_viewport publishes the available height as a custom property', async () => {
    const anchor = anchorAt(300, 300)
    const { floating } = place(ref({ anchor: () => anchor, fit_viewport: true }))
    await flushPromises()

    expect(
      parseFloat(floating.value.style.getPropertyValue('--popover-available-height'))
    ).toBeGreaterThan(0)
  })

  test('without either size option no size middleware writes to the element', async () => {
    const anchor = anchorAt(300, 300)
    const { floating } = place(ref({ anchor: () => anchor }))
    await flushPromises()

    expect(floating.value.style.minWidth).toBe('')
    expect(floating.value.style.getPropertyValue('--popover-available-height')).toBe('')
  })

  test('a rect anchor positions the floating element', async () => {
    const rect = new DOMRect(300, 300, 80, 30)
    const { result } = place(ref({ anchor: () => rect }))
    await flushPromises()

    expect(result.style.value.position).toBe('fixed')
    expect(result.style.value.left).toBeDefined()
  })

  test('an inactive placement never positions', async () => {
    const anchor = anchorAt(300, 300)
    const { result } = place(ref({ anchor: () => anchor }), { active: false })
    await flushPromises()

    let placed = false
    void result.placed().then(() => {
      placed = true
    })
    await flushPromises()

    expect(placed).toBe(false)
  })

  test('placed resolves once the floating element is positioned', async () => {
    const anchor = anchorAt(300, 300)
    const { result } = place(ref({ anchor: () => anchor }))

    await result.placed()

    expect(result.style.value.left).toBeDefined()
  })

  test('placed resolves immediately when already positioned', async () => {
    const anchor = anchorAt(300, 300)
    const { result } = place(ref({ anchor: () => anchor }))
    await result.placed()

    await expect(result.placed()).resolves.toBeUndefined()
  })

  test('the look defaults to no pop, a 100ms fade and no arrow', () => {
    const { result } = place(ref({ anchor: () => undefined }))

    expect(result.look.value).toEqual({
      arrow_el: null,
      arrow_reach: 0,
      arrow_size: 0,
      pop: false,
      fade_ms: 100
    })
  })

  test('useAnchoredFrame outside a placement is undefined', () => {
    let frame = 'unset'
    const app = createApp({
      setup() {
        frame = useAnchoredFrame()
        return () => null
      }
    })
    app.mount(document.createElement('div'))

    expect(frame).toBeUndefined()
    app.unmount()
  })
})
