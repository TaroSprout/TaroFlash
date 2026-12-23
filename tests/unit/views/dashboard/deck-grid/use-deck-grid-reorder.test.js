import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'

// jsdom does not implement PointerEvent; shim it as a MouseEvent subclass so
// clientX/clientY/pointerType/button are readable.
if (!globalThis.PointerEvent) {
  globalThis.PointerEvent = class PointerEvent extends MouseEvent {
    constructor(type, init = {}) {
      super(type, init)
      this.pointerType = init.pointerType ?? 'mouse'
    }
  }
}

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const {
  moveDeckMock,
  warnMock,
  useNoticeStoreMock,
  liftListItemMock,
  dropListItemMock,
  reorderDragState
} = vi.hoisted(() => {
  const moveDeckMock = vi.fn()
  const warnMock = vi.fn()
  return {
    moveDeckMock,
    warnMock,
    useNoticeStoreMock: vi.fn(() => ({ warn: warnMock })),
    liftListItemMock: vi.fn(),
    dropListItemMock: vi.fn(),
    // Captures the options useReorderDrag was called with, so tests can
    // invoke onReorder / geometry.idealIndex directly. The real drag engine
    // (pointer tracking, hysteresis) is covered in use-reorder-drag.test.js.
    reorderDragState: { captured_opts: null }
  }
})

vi.mock('@/composables/data', () => ({ useDeckWrites: () => ({ moveDeck: moveDeckMock }) }))
vi.mock('@/stores/notice-store', () => ({ useNoticeStore: useNoticeStoreMock }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key) => key }) }))
vi.mock('@/utils/animations/list-item', () => ({
  liftListItem: liftListItemMock,
  dropListItem: dropListItemMock
}))
vi.mock('@/composables/use-reorder-drag', () => ({
  useReorderDrag: vi.fn((opts) => {
    reorderDragState.captured_opts = opts
    // Mirror the real engine: start(index) sets dragging_index — the
    // beginDrag lift logic reads it right after calling start(). Exposed on
    // reorderDragState so tests can also drive it directly (e.g. simulating
    // the engine clearing it back to null on drop).
    const dragging_index = ref(null)
    reorderDragState.dragging_index = dragging_index
    return {
      dragging_index,
      shouldTransition: vi.fn(() => false),
      dragOffset: vi.fn((index) => ({ x: index, y: index * 2 })),
      start: vi.fn((index) => {
        dragging_index.value = index
      })
    }
  })
}))

import { useDeckGridReorder } from '@/views/dashboard/deck-grid/use-deck-grid-reorder'

// ── Helpers ───────────────────────────────────────────────────────────────────

function withSetup(composable) {
  let result
  const app = createApp({
    setup() {
      result = composable()
      return () => {}
    }
  })
  const el = document.createElement('div')
  document.body.appendChild(el)
  app.mount(el)
  return { result, app, el }
}

function deck(id, overrides = {}) {
  return { id: String(id), title: `Deck ${id}`, ...overrides }
}

function pointerEvent(type, opts = {}) {
  return new PointerEvent(type, { bubbles: true, cancelable: true, ...opts })
}

function makeGrid() {
  const el = document.createElement('div')
  el.style.gridTemplateColumns = '192px 192px 192px'
  el.style.columnGap = '12px'
  el.style.rowGap = '12px'
  document.body.appendChild(el)
  return el
}

let app

function mountReorder(decks) {
  const mounted = withSetup(() => useDeckGridReorder(ref(makeGrid()), decks, ref(true)))
  app = mounted.app
  return mounted.result
}

function shownIds(reorder) {
  return reorder.order.value.map(({ id }) => id)
}

beforeEach(() => {
  moveDeckMock.mockReset().mockResolvedValue(undefined)
  warnMock.mockClear()
  liftListItemMock.mockClear()
  dropListItemMock.mockClear()
  reorderDragState.captured_opts = null
})

afterEach(() => {
  app?.unmount()
  app = null
  document.body.replaceChildren()
})

// ── reorderDeck (the onReorder callback wired into useReorderDrag) ────────────

describe('useDeckGridReorder — reorderDeck (via the captured onReorder callback)', () => {
  test.each([
    ['in the middle', 0, 1, { after: '2', before: '3' }, ['2', '1', '3']],
    ['first', 2, 0, { after: null, before: '1' }, ['3', '1', '2']],
    ['last', 0, 2, { after: '3', before: null }, ['2', '3', '1']]
  ])('a deck dropped %s moves between its new neighbours', (_case, from, to, place, shown) => {
    const decks = [deck(1), deck(2), deck(3)]
    const reorder = mountReorder(() => decks)

    reorderDragState.captured_opts.onReorder(from, to)

    expect(moveDeckMock).toHaveBeenCalledExactlyOnceWith({ id: decks[from].id, ...place })
    expect(shownIds(reorder)).toEqual(shown)
  })

  test('a second drop before the list updates works from the order on screen', () => {
    const decks = [deck(1), deck(2), deck(3)]
    const reorder = mountReorder(() => decks)

    reorderDragState.captured_opts.onReorder(0, 2)
    reorderDragState.captured_opts.onReorder(0, 1)

    expect(moveDeckMock).toHaveBeenLastCalledWith({ id: '2', after: '3', before: '1' })
    expect(shownIds(reorder)).toEqual(['3', '2', '1'])
  })

  test('a lone deck is not moved', () => {
    mountReorder(() => [deck(1)])

    reorderDragState.captured_opts.onReorder(0, 0)

    expect(moveDeckMock).not.toHaveBeenCalled()
  })

  test('a failed move shows a warning toast and puts the deck back', async () => {
    moveDeckMock.mockRejectedValueOnce(new Error('write failed'))
    const decks = [deck(1), deck(2)]
    const reorder = mountReorder(() => decks)

    reorderDragState.captured_opts.onReorder(0, 1)
    expect(shownIds(reorder)).toEqual(['2', '1'])
    await flushPromises()

    expect(warnMock).toHaveBeenCalledExactlyOnceWith('toast.warn.reorder-failed')
    expect(shownIds(reorder)).toEqual(['1', '2'])
  })
})

// ── dragTransform / jiggleStyle ────────────────────────────────────────────────

describe('useDeckGridReorder — dragTransform', () => {
  test('builds a translate() string from the reorder engine offset', () => {
    const grid_el = ref(makeGrid())
    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    expect(reorder.dragTransform(3)).toBe('translate(3px, 6px)')
  })
})

describe('useDeckGridReorder — jiggleStyle', () => {
  test('varies delay and duration CSS custom properties per index', () => {
    const grid_el = ref(makeGrid())
    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    const a = reorder.jiggleStyle(0)
    const b = reorder.jiggleStyle(1)
    expect(a['--jiggle-delay']).not.toBe(b['--jiggle-delay'])
    expect(a['--jiggle-duration']).not.toBe(b['--jiggle-duration'])
  })

  test('sets a lighter --jiggle-rotation than the deck-view card grid default', () => {
    const grid_el = ref(makeGrid())
    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    expect(reorder.jiggleStyle(0)['--jiggle-rotation']).toBe('0.7deg')
  })
})

// ── onItemPointerdown ──────────────────────────────────────────────────────────

describe('useDeckGridReorder — onItemPointerdown', () => {
  test('is a no-op when not editing', () => {
    const grid_el = ref(makeGrid())
    let reorder
    let editing = false
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => editing
      )
    ))

    reorder.onItemPointerdown(0, pointerEvent('pointerdown', { pointerType: 'mouse' }))
    expect(reorder.dragging_index.value).toBeNull()
  })

  test('a mouse pointerdown begins the drag immediately (start is called on the drag engine)', () => {
    const grid_el = ref(makeGrid())
    const item_el = document.createElement('div')
    item_el.dataset.testid = 'deck-grid__item'
    const thumb_el = document.createElement('div')
    thumb_el.dataset.testid = 'deck-thumbnail'
    item_el.appendChild(thumb_el)
    document.body.appendChild(item_el)

    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    const event = pointerEvent('pointerdown', { pointerType: 'mouse' })
    Object.defineProperty(event, 'target', { value: thumb_el })
    reorder.onItemPointerdown(0, event)

    // start(0) set dragging_index on the mocked engine; beginDrag then found
    // the matching deck-thumbnail child within the item and lifted it.
    expect(reorder.dragging_index.value).toBe(0)
    expect(liftListItemMock).toHaveBeenCalledWith(thumb_el)
    item_el.remove()
  })

  test('does not lift anything when the pointerdown target has no matching deck-grid__item ancestor', () => {
    const grid_el = ref(makeGrid())
    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    const event = pointerEvent('pointerdown', { pointerType: 'mouse' })
    Object.defineProperty(event, 'target', { value: document.createElement('div') })
    reorder.onItemPointerdown(0, event)

    expect(liftListItemMock).not.toHaveBeenCalled()
  })

  test('a touch pointerdown does not begin the drag before the hold elapses', () => {
    const grid_el = ref(makeGrid())
    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    const event = pointerEvent('pointerdown', { pointerType: 'touch', clientX: 0, clientY: 0 })
    reorder.onItemPointerdown(0, event)

    // No crash and no immediate drag start — the hold timer hasn't elapsed.
    expect(reorder.dragging_index.value).toBeNull()
  })

  test('a touch hold that elapses without moving begins the drag', () => {
    vi.useFakeTimers()
    const grid_el = ref(makeGrid())
    const item_el = document.createElement('div')
    item_el.dataset.testid = 'deck-grid__item'
    const thumb_el = document.createElement('div')
    thumb_el.dataset.testid = 'deck-thumbnail'
    item_el.appendChild(thumb_el)
    document.body.appendChild(item_el)

    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    const event = pointerEvent('pointerdown', { pointerType: 'touch', clientX: 0, clientY: 0 })
    Object.defineProperty(event, 'target', { value: thumb_el })
    reorder.onItemPointerdown(0, event)

    vi.advanceTimersByTime(300)

    expect(reorder.dragging_index.value).toBe(0)
    expect(liftListItemMock).toHaveBeenCalledWith(thumb_el)

    item_el.remove()
    vi.useRealTimers()
  })

  test('moving the finger past the hold tolerance cancels the pending hold', () => {
    vi.useFakeTimers()
    const grid_el = ref(makeGrid())
    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1)],
        () => true
      )
    ))

    const event = pointerEvent('pointerdown', { pointerType: 'touch', clientX: 0, clientY: 0 })
    reorder.onItemPointerdown(0, event)

    window.dispatchEvent(pointerEvent('pointermove', { clientX: 50, clientY: 50 }))
    vi.advanceTimersByTime(300)

    // The hold was cancelled by the move, so the drag never started.
    expect(reorder.dragging_index.value).toBeNull()
    expect(liftListItemMock).not.toHaveBeenCalled()

    vi.useRealTimers()
  })
})

describe('useDeckGridReorder — geometry passed to the drag engine', () => {
  test('geometry.position places an index at its column and row pitch offset', () => {
    const grid_el = ref(makeGrid())
    ;({ app } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1), deck(2)],
        () => true
      )
    ))

    const { position } = reorderDragState.captured_opts.geometry
    expect(position(1)).toEqual({ x: 204, y: 0 })
    const { x, y } = position(4)
    expect(x).toBe(204)
    expect(y).toBeCloseTo(231.4286, 4)
  })
})

// ── drop-settle watch ──────────────────────────────────────────────────────────

describe('useDeckGridReorder — settling the lifted card on drag end', () => {
  test('drops the lifted card once dragging_index returns to null', async () => {
    const grid_el = ref(makeGrid())
    const item_el = document.createElement('div')
    item_el.dataset.testid = 'deck-grid__item'
    const thumb_el = document.createElement('div')
    thumb_el.dataset.testid = 'deck-thumbnail'
    item_el.appendChild(thumb_el)
    document.body.appendChild(item_el)

    let reorder
    ;({ app, result: reorder } = withSetup(() =>
      useDeckGridReorder(
        () => grid_el.value,
        () => [deck(1), deck(2)],
        () => true
      )
    ))

    const event = pointerEvent('pointerdown', { pointerType: 'mouse' })
    Object.defineProperty(event, 'target', { value: thumb_el })
    reorder.onItemPointerdown(0, event)
    expect(reorder.dragging_index.value).toBe(0)
    // Let the watch register the non-null → this transition before flipping
    // back to null, otherwise both mutations coalesce into a single no-op
    // flush (same value before/after).
    await nextTick()

    // The drag engine clears dragging_index on drop (simulated directly here
    // since the real engine is mocked out).
    reorderDragState.dragging_index.value = null
    await nextTick()

    expect(dropListItemMock).toHaveBeenCalledWith(thumb_el)
    item_el.remove()
  })
})
