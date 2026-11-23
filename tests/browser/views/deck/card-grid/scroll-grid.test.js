import '@/styles/main.css'
import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { TransitionGroup, defineComponent, h, nextTick, ref } from 'vue'
import { buildList } from '@tests/helpers/pluck'

// Wraps the real useWindowVirtualizer so existing tests keep exercising real
// geometry, while exposing a spy on the returned virtualizer's `measure` so
// the resize-debounce tests below can assert on it without reaching into
// wrapper.vm. The underlying shallowRef never swaps its `.value` instance
// (see @tanstack/vue-virtual's useVirtualizerBase), so spying once after
// creation stays valid for the component's whole lifetime.
const { captured_measure_spy } = vi.hoisted(() => ({ captured_measure_spy: { fn: null } }))
vi.mock('@tanstack/vue-virtual', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useWindowVirtualizer: (options) => {
      const virtualizer = actual.useWindowVirtualizer(options)
      captured_measure_spy.fn = vi.spyOn(virtualizer.value, 'measure')
      return virtualizer
    }
  }
})

// Reorder-hold mode arbitration (mouse-immediate vs touch-waits-out-the-hold)
// is a shared contract with usePressHold/useReorderDrag — mocked here so the
// pointerdown obligations below assert on the wiring, not the engines' own
// internals (covered directly in press-hold.test.js and use-reorder-drag.test.js).
const {
  reorderStartMock,
  pressHoldArmMock,
  pressHoldCancelMock,
  liftListItemMock,
  dropListItemMock
} = vi.hoisted(() => ({
  reorderStartMock: vi.fn(),
  pressHoldArmMock: vi.fn(),
  pressHoldCancelMock: vi.fn(),
  liftListItemMock: vi.fn(),
  dropListItemMock: vi.fn()
}))
// Reactive state shared between the mock factory and tests — created at
// module level (not inside vi.hoisted) so Vue's ref() is available. Captures
// the options object scroll-grid.vue builds for useReorderDrag so tests can
// invoke its getters/geometry directly (the real geometry/scroll math is
// exercised this way, same pattern as use-deck-grid-reorder.test.js).
const reorderDraggingIndex = ref(null)
const reorderCaptured = { opts: null }
vi.mock('@/composables/use-reorder-drag', () => ({
  useReorderDrag: (opts) => {
    reorderCaptured.opts = opts
    return {
      dragging_index: reorderDraggingIndex,
      shouldTransition: () => false,
      dragOffset: () => ({ x: 0, y: 0 }),
      start: (index, event) => {
        reorderDraggingIndex.value = index
        reorderStartMock(index, event)
      }
    }
  }
}))
vi.mock('@/composables/ui/press-hold', () => ({
  usePressHold: () => ({ arm: pressHoldArmMock, cancel: pressHoldCancelMock })
}))
vi.mock('@/utils/animations/list-item', () => ({
  liftListItem: liftListItemMock,
  dropListItem: dropListItemMock
}))

const GridItemStub = defineComponent({
  name: 'GridItem',
  props: ['card', 'side', 'card_attributes', 'selected'],
  setup(props) {
    return () =>
      h('div', {
        'data-testid': 'grid-item-stub',
        'data-card-id': props.card?.id,
        'data-side': props.side,
        'data-selected': String(props.selected)
      })
  }
})

import ScrollGrid from '@/views/deck/card-grid/scroll-grid.vue'
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { cardSearchKey } from '@/views/deck/composables/card-search'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { GRID_REFLOW_DURATION } from '@/composables/ui/grid-reflow'

function makeEditor({
  card_attributes = ref({ front: {}, back: {} }),
  hasNextPage = false,
  isLoading = false,
  observeSentinel = vi.fn(),
  reorderCard = vi.fn()
} = {}) {
  return {
    selection: { isCardSelected: vi.fn().mockReturnValue(false) },
    card_attributes,
    hasNextPage: ref(hasNextPage),
    isLoading: ref(isLoading),
    observeSentinel,
    reorderCard
  }
}

function makeShell({ grid_face = 'front', is_rearranging = false } = {}) {
  return {
    grid_face: ref(grid_face),
    is_view: ref(true),
    is_rearranging: ref(is_rearranging),
    toggleRearrange: vi.fn()
  }
}

function makeSearch({ is_active = false, displayed_cards = [], no_results = false } = {}) {
  return {
    is_active: ref(is_active),
    displayed_cards: ref(displayed_cards),
    no_results: ref(no_results)
  }
}

function cards(n) {
  return buildList(n, (id) => ({
    id,
    client_id: `c${id}`,
    front_text: `q${id}`,
    back_text: `a${id}`
  }))
}

function stubOf(wrapper, card_id) {
  return wrapper
    .findAll('[data-testid="grid-item-stub"]')
    .find((stub) => stub.attributes('data-card-id') === String(card_id))
}

function itemOf(wrapper, card_id) {
  return stubOf(wrapper, card_id)?.element.closest('[data-testid="card-grid__item"]')
}

let hosts = []

async function mountSettled(...args) {
  const wrapper = mountScrollGrid(...args)
  await flushPromises()
  return wrapper
}

function mountScrollGrid(
  editor = makeEditor(),
  shell = makeShell(),
  search = makeSearch(),
  stubs = {}
) {
  const host = document.createElement('div')
  host.style.width = '1000px'
  document.body.appendChild(host)
  hosts.push(host)

  return shallowMount(ScrollGrid, {
    attachTo: host,
    global: {
      provide: {
        [cardEditorKey]: editor,
        [deckViewShellKey]: shell,
        [cardSearchKey]: search
      },
      stubs: { GridItem: GridItemStub, ...stubs }
    }
  })
}

describe('card-grid/scroll-grid', () => {
  beforeEach(() => {
    localStorage.clear()
    reorderStartMock.mockClear()
    pressHoldArmMock.mockClear()
    pressHoldCancelMock.mockClear()
    liftListItemMock.mockClear()
    dropListItemMock.mockClear()
    reorderDraggingIndex.value = null
    reorderCaptured.opts = null
  })

  afterEach(() => {
    hosts.forEach((host) => host.remove())
    hosts = []
  })

  test('renders the grid container', () => {
    const wrapper = mountScrollGrid()
    expect(wrapper.find('[data-testid="card-grid-container"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="card-grid"]').exists()).toBe(true)
  })

  test('the initial synchronous render is height 0px, not an inflated single-column fallback', async () => {
    const search = makeSearch({
      displayed_cards: [
        { id: 1, client_id: 'c1', front_text: 'q1', back_text: 'a1' },
        { id: 2, client_id: 'c2', front_text: 'q2', back_text: 'a2' },
        { id: 3, client_id: 'c3', front_text: 'q3', back_text: 'a3' }
      ]
    })
    const wrapper = mountScrollGrid(makeEditor(), makeShell(), search)

    // measureLayout() runs in onMounted, but its reactive DOM patch is flushed
    // on the next microtask — inspect before that flush to catch the true
    // first-paint state.
    expect(wrapper.find('[data-testid="card-grid"]').attributes('style')).toContain('height: 0px')

    await nextTick()

    expect(wrapper.find('[data-testid="card-grid"]').attributes('style')).not.toContain(
      'height: 0px'
    )
  })

  // ── displayed_cards (from cardSearchKey) drives the grid ─────────────────

  test('renders one grid-item per card in displayed_cards', async () => {
    const search = makeSearch({
      displayed_cards: [
        { id: 1, client_id: 'c1', front_text: 'q1', back_text: 'a1' },
        { id: 2, client_id: 'c2', front_text: 'q2', back_text: 'a2' },
        { id: 3, client_id: 'c3', front_text: 'q3', back_text: 'a3' }
      ]
    })
    const wrapper = await mountSettled(makeEditor(), makeShell(), search)
    const items = wrapper.findAll('[data-testid="grid-item-stub"]')
    expect(items).toHaveLength(3)
  })

  test('passes shell.grid_face as the side prop to its grid-items', async () => {
    const search = makeSearch({
      displayed_cards: [{ id: 1, client_id: 'c1', front_text: 'q', back_text: 'a' }]
    })
    const wrapper = await mountSettled(makeEditor(), makeShell({ grid_face: 'back' }), search)
    expect(wrapper.find('[data-testid="grid-item-stub"]').attributes('data-side')).toBe('back')
  })

  test('grid-item side updates reactively when shell.grid_face changes', async () => {
    const search = makeSearch({
      displayed_cards: [{ id: 1, client_id: 'c1', front_text: 'q', back_text: 'a' }]
    })
    const shell = makeShell({ grid_face: 'front' })
    const wrapper = await mountSettled(makeEditor(), shell, search)
    expect(wrapper.find('[data-testid="grid-item-stub"]').attributes('data-side')).toBe('front')

    shell.grid_face.value = 'back'
    await nextTick()

    expect(wrapper.find('[data-testid="grid-item-stub"]').attributes('data-side')).toBe('back')
  })

  test('does not render the infinite-scroll sentinel when hasNextPage is false', () => {
    const editor = makeEditor({ hasNextPage: false })
    const wrapper = mountScrollGrid(editor)
    expect(wrapper.find('[data-testid="card-grid__sentinel"]').exists()).toBe(false)
  })

  test('renders the infinite-scroll sentinel only when hasNextPage is true', () => {
    const editor = makeEditor({ hasNextPage: true })
    const wrapper = mountScrollGrid(editor)
    expect(wrapper.find('[data-testid="card-grid__sentinel"]').exists()).toBe(true)
  })

  test('calls observeSentinel on mount', () => {
    const editor = makeEditor()
    mountScrollGrid(editor)
    expect(editor.observeSentinel).toHaveBeenCalledOnce()
  })

  test('shows loading text inside the sentinel when isLoading is true', () => {
    const editor = makeEditor({ hasNextPage: true, isLoading: true })
    const wrapper = mountScrollGrid(editor)
    expect(wrapper.find('[data-testid="card-grid__sentinel"]').text()).toContain('Loading')
  })

  test('renders an empty grid when displayed_cards is empty', () => {
    const wrapper = mountScrollGrid()
    expect(wrapper.findAll('[data-testid="grid-item-stub"]')).toHaveLength(0)
    expect(wrapper.find('[data-testid="card-grid"]').exists()).toBe(true)
  })

  test('grid-item selected is false when card.id is undefined', async () => {
    const search = makeSearch({
      displayed_cards: [{ client_id: 'c1', front_text: 'q', back_text: 'a' }]
    })
    const wrapper = await mountSettled(makeEditor(), makeShell(), search)
    expect(wrapper.find('[data-testid="grid-item-stub"]').attributes('data-selected')).toBe('false')
  })

  // ── search integration ────────────────────────────────────────────────────

  test('shows card-grid__no-results when no_results is true', () => {
    const search = makeSearch({ no_results: true })
    const wrapper = mountScrollGrid(makeEditor(), makeShell(), search)
    expect(wrapper.find('[data-testid="card-grid__no-results"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="card-grid"]').exists()).toBe(false)
  })

  test('hides card-grid__no-results when no_results is false', () => {
    const search = makeSearch({ no_results: false })
    const wrapper = mountScrollGrid(makeEditor(), makeShell(), search)
    expect(wrapper.find('[data-testid="card-grid__no-results"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="card-grid"]').exists()).toBe(true)
  })

  test('hides the sentinel when is_active is true even if hasNextPage is true', () => {
    const editor = makeEditor({ hasNextPage: true })
    const search = makeSearch({ is_active: true })
    const wrapper = mountScrollGrid(editor, makeShell(), search)
    expect(wrapper.find('[data-testid="card-grid__sentinel"]').exists()).toBe(false)
  })

  test('shows the sentinel when hasNextPage is true and is_active is false', () => {
    const editor = makeEditor({ hasNextPage: true })
    const search = makeSearch({ is_active: false })
    const wrapper = mountScrollGrid(editor, makeShell(), search)
    expect(wrapper.find('[data-testid="card-grid__sentinel"]').exists()).toBe(true)
  })

  test('renders search result cards from displayed_cards with correct client_id keys', async () => {
    const search = makeSearch({
      is_active: true,
      displayed_cards: [
        { id: 10, client_id: '10', front_text: 'result1', back_text: 'ans1' },
        { id: 20, client_id: '20', front_text: 'result2', back_text: 'ans2' }
      ]
    })
    const wrapper = await mountSettled(makeEditor(), makeShell(), search)
    const items = wrapper.findAll('[data-testid="grid-item-stub"]')
    expect(items).toHaveLength(2)
    expect(items[0].attributes('data-card-id')).toBe('10')
    expect(items[1].attributes('data-card-id')).toBe('20')
  })

  describe('scroll margin re-measure', () => {
    const RealResizeObserver = window.ResizeObserver
    let body_resize_callback

    beforeEach(() => {
      window.ResizeObserver = class extends RealResizeObserver {
        constructor(callback) {
          super(callback)
          this.callback = callback
        }

        observe(target, options) {
          if (target === document.body) body_resize_callback = this.callback
          super.observe(target, options)
        }
      }
    })

    afterEach(() => {
      vi.useRealTimers()
      window.ResizeObserver = RealResizeObserver
      body_resize_callback = undefined
    })

    test('re-measures the virtualizer when the scroll margin is re-measured with unchanged geometry', async () => {
      mountScrollGrid()
      await flushPromises()
      vi.useFakeTimers()
      captured_measure_spy.fn.mockClear()

      body_resize_callback([])
      vi.advanceTimersByTime(120)

      expect(captured_measure_spy.fn).toHaveBeenCalledTimes(1)
    })
  })

  // ── reorder pointerdown mode arbitration ────────────────────
  // Mouse picks up immediately; touch waits out a press-and-hold so a plain
  // swipe still scrolls the grid. Outside rearrange mode (or while search is
  // active) the grid must not touch the drag engine at all.

  describe('reorder pointerdown mode arbitration', () => {
    function firstItem(wrapper) {
      return wrapper.find('[data-testid="card-grid__item"]')
    }

    function search(cards) {
      return makeSearch({ displayed_cards: cards })
    }

    const ONE_CARD = [{ id: 1, client_id: 'c1', front_text: 'q', back_text: 'a' }]

    test('a mouse pointerdown in rearrange mode begins the drag immediately', async () => {
      const shell = makeShell({ is_rearranging: true })
      const wrapper = await mountSettled(makeEditor(), shell, search(ONE_CARD))

      await firstItem(wrapper).trigger('pointerdown', { pointerType: 'mouse' })

      expect(reorderStartMock).toHaveBeenCalledWith(0, expect.anything())
      expect(pressHoldArmMock).not.toHaveBeenCalled()
    })

    test('a touch pointerdown in rearrange mode arms the hold instead of starting immediately', async () => {
      const shell = makeShell({ is_rearranging: true })
      const wrapper = await mountSettled(makeEditor(), shell, search(ONE_CARD))

      await firstItem(wrapper).trigger('pointerdown', { pointerType: 'touch' })

      expect(pressHoldArmMock).toHaveBeenCalledTimes(1)
      expect(reorderStartMock).not.toHaveBeenCalled()
    })

    test('the touch hold firing begins the drag', async () => {
      const shell = makeShell({ is_rearranging: true })
      const wrapper = await mountSettled(makeEditor(), shell, search(ONE_CARD))

      await firstItem(wrapper).trigger('pointerdown', { pointerType: 'touch' })
      const onHold = pressHoldArmMock.mock.calls[0][1]
      onHold()

      expect(reorderStartMock).toHaveBeenCalledWith(0, expect.anything())
    })

    test('outside rearrange mode, pointerdown is a no-op (grid does not touch the drag engine)', async () => {
      const shell = makeShell({ is_rearranging: false })
      const wrapper = await mountSettled(makeEditor(), shell, search(ONE_CARD))

      await firstItem(wrapper).trigger('pointerdown', { pointerType: 'touch' })

      expect(pressHoldArmMock).not.toHaveBeenCalled()
      expect(reorderStartMock).not.toHaveBeenCalled()
    })

    test('while search is active, pointerdown is a no-op even in rearrange mode', async () => {
      const shell = makeShell({ is_rearranging: true })
      const active_search = makeSearch({ is_active: true, displayed_cards: ONE_CARD })
      const wrapper = await mountSettled(makeEditor(), shell, active_search)

      await firstItem(wrapper).trigger('pointerdown', { pointerType: 'touch' })

      expect(pressHoldArmMock).not.toHaveBeenCalled()
      expect(reorderStartMock).not.toHaveBeenCalled()
    })

    test('once the drag actually starts, the matching grid-item element is lifted', async () => {
      const shell = makeShell({ is_rearranging: true })
      const wrapper = await mountSettled(makeEditor(), shell, search(ONE_CARD))
      const item_el = firstItem(wrapper).element
      const inner = document.createElement('div')
      inner.dataset.testid = 'grid-item'
      item_el.appendChild(inner)

      const event = new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerType: 'mouse'
      })
      Object.defineProperty(event, 'target', { value: inner })
      item_el.dispatchEvent(event)

      expect(liftListItemMock).toHaveBeenCalledWith(inner)
    })

    test('settles the lifted card once the drag ends (dragging_index returns to null)', async () => {
      const shell = makeShell({ is_rearranging: true })
      const wrapper = await mountSettled(makeEditor(), shell, search(ONE_CARD))
      const item_el = firstItem(wrapper).element
      const inner = document.createElement('div')
      inner.dataset.testid = 'grid-item'
      item_el.appendChild(inner)

      const event = new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerType: 'mouse'
      })
      Object.defineProperty(event, 'target', { value: inner })
      item_el.dispatchEvent(event)
      await nextTick()

      reorderDraggingIndex.value = null
      await nextTick()

      expect(dropListItemMock).toHaveBeenCalledWith(inner)
    })
  })

  describe('idle jiggle rotation', () => {
    const ONE_CARD = [{ id: 1, client_id: 'c1', front_text: 'q', back_text: 'a' }]

    test('does not set --jiggle-rotation, leaving the shared 1.4deg default in effect', async () => {
      const wrapper = await mountSettled(
        makeEditor(),
        makeShell(),
        makeSearch({ displayed_cards: ONE_CARD })
      )

      const style = wrapper.find('[data-testid="grid-item-stub"]').attributes('style') ?? ''
      expect(style).not.toContain('--jiggle-rotation')
    })

    test('still varies --jiggle-delay and --jiggle-duration per card index', async () => {
      const wrapper = await mountSettled(
        makeEditor(),
        makeShell(),
        makeSearch({ displayed_cards: cards(2) })
      )

      const items = wrapper.findAll('[data-testid="grid-item-stub"]')
      const first_style = items[0].attributes('style') ?? ''
      const second_style = items[1].attributes('style') ?? ''
      expect(first_style).toContain('--jiggle-delay')
      expect(first_style).not.toBe(second_style)
    })
  })

  // ── useReorderDrag options — real geometry/scroll closures ──
  // The engine itself is mocked above (so pointerdown tests assert on wiring,
  // not the engine's internals) — these tests invoke the captured option
  // getters directly so the real count/enabled/topInset/maxScroll/geometry
  // closures scroll-grid.vue builds are still exercised.

  // ── reflow transition ───────────────────────────────────────
  // A delete leaves a gap the survivors slide into. The very first delete
  // after a page load must slide exactly like every later one — the grid
  // starting from an empty list (page still loading) must not itself count
  // as that first edit.

  describe('reflow transition', () => {
    function moveClassOf(wrapper) {
      return wrapper.findComponent(TransitionGroup).props('moveClass')
    }

    test('does not animate the cards.length change that fills a still-loading grid', async () => {
      const search = makeSearch({ displayed_cards: [] })
      const wrapper = mountScrollGrid(makeEditor(), makeShell(), search)

      search.displayed_cards.value = cards(3)
      await nextTick()

      expect(moveClassOf(wrapper)).toBeUndefined()
    })

    test('a grid mounted with cards already loaded animates its very first delete, not just later ones', async () => {
      const search = makeSearch({ displayed_cards: cards(3) })
      const wrapper = mountScrollGrid(makeEditor(), makeShell(), search)

      search.displayed_cards.value = cards(2)
      await nextTick()

      expect(moveClassOf(wrapper)).toBeTruthy()
    })

    test('the first delete after that load slides the survivors, same as every later one', async () => {
      vi.useFakeTimers()
      try {
        const search = makeSearch({ displayed_cards: [] })
        const wrapper = mountScrollGrid(makeEditor(), makeShell(), search)

        search.displayed_cards.value = cards(3)
        await nextTick()

        search.displayed_cards.value = cards(2)
        await nextTick()
        expect(moveClassOf(wrapper)).toBeTruthy()

        vi.advanceTimersByTime(GRID_REFLOW_DURATION)
        await nextTick()
        expect(moveClassOf(wrapper)).toBeUndefined()

        search.displayed_cards.value = cards(1)
        await nextTick()
        expect(moveClassOf(wrapper)).toBeTruthy()
      } finally {
        vi.useRealTimers()
      }
    })

    test('does not animate a same-length reorder (drag-drop resort)', async () => {
      const search = makeSearch({ displayed_cards: cards(2) })
      const wrapper = mountScrollGrid(makeEditor(), makeShell(), search)

      search.displayed_cards.value = [...cards(2)].reverse()
      await nextTick()

      expect(moveClassOf(wrapper)).toBeUndefined()
    })

    test('pins a leaving card absolute so survivors reflow without it', async () => {
      const search = makeSearch({ displayed_cards: cards(2) })
      const wrapper = mountScrollGrid(makeEditor(), makeShell(), search, {
        TransitionGroup: false
      })
      await flushPromises()

      search.displayed_cards.value = cards(1)
      await nextTick()

      expect(getComputedStyle(itemOf(wrapper, 2)).position).toBe('absolute')
      expect(getComputedStyle(itemOf(wrapper, 1)).position).not.toBe('absolute')
    })
  })

  describe('useReorderDrag options passed by scroll-grid', () => {
    test('count reflects the live displayed_cards length', () => {
      const search_state = makeSearch({
        displayed_cards: [
          { id: 1, client_id: 'c1', front_text: 'q', back_text: 'a' },
          { id: 2, client_id: 'c2', front_text: 'q', back_text: 'a' }
        ]
      })
      mountScrollGrid(makeEditor(), makeShell(), search_state)

      expect(reorderCaptured.opts.count()).toBe(2)
    })

    test('enabled is true only when rearranging and search is not active', () => {
      mountScrollGrid(makeEditor(), makeShell({ is_rearranging: true }), makeSearch())
      expect(reorderCaptured.opts.enabled()).toBe(true)

      mountScrollGrid(
        makeEditor(),
        makeShell({ is_rearranging: true }),
        makeSearch({ is_active: true })
      )
      expect(reorderCaptured.opts.enabled()).toBe(false)

      mountScrollGrid(makeEditor(), makeShell({ is_rearranging: false }), makeSearch())
      expect(reorderCaptured.opts.enabled()).toBe(false)
    })

    test('topInset falls back to 0 when no sticky toolbar is present in the document', () => {
      mountScrollGrid()
      expect(reorderCaptured.opts.topInset()).toBe(0)
    })

    test('maxScroll returns a finite number derived from scroll_margin and viewport height', () => {
      mountScrollGrid()
      expect(Number.isFinite(reorderCaptured.opts.maxScroll())).toBe(true)
    })
  })

  describe('measured grid geometry', () => {
    test('drag positions wrap to the next row at the rendered column count', async () => {
      const wrapper = mountScrollGrid(
        makeEditor(),
        makeShell(),
        makeSearch({ displayed_cards: cards(40) })
      )
      await flushPromises()

      const items = wrapper.findAll('[data-testid="card-grid__item"]')
      const first_top = items[0].element.offsetTop
      const columns = items.findIndex((item) => item.element.offsetTop !== first_top)
      const { position } = reorderCaptured.opts.geometry
      expect(columns).toBeGreaterThan(1)
      expect(position(columns).y).toBeCloseTo(items[columns].element.offsetTop - first_top, 0)
    })

    test('drag positions follow the rendered cells of the css grid', async () => {
      const wrapper = mountScrollGrid(
        makeEditor(),
        makeShell(),
        makeSearch({ displayed_cards: cards(40) })
      )
      await flushPromises()

      const items = wrapper.findAll('[data-testid="card-grid__item"]')
      const { position } = reorderCaptured.opts.geometry
      expect(position(1).x).toBeCloseTo(
        items[1].element.offsetLeft - items[0].element.offsetLeft,
        0
      )
    })

    test('idealIndex moves one column per column pitch of horizontal drag', async () => {
      mountScrollGrid(makeEditor(), makeShell(), makeSearch({ displayed_cards: cards(40) }))
      await flushPromises()

      const { idealIndex, position } = reorderCaptured.opts.geometry
      expect(idealIndex(0, position(1).x, 0)).toBeCloseTo(1)
    })

    async function mountDraggingFirstCard() {
      const wrapper = await mountSettled(
        makeEditor(),
        makeShell({ is_rearranging: true }),
        makeSearch({ displayed_cards: cards(300) })
      )
      reorderDraggingIndex.value = 0
      await flushPromises()
      window.scrollTo(0, 6000)
      await vi.waitFor(() => expect(stubOf(wrapper, 150)).toBeDefined())

      return wrapper
    }

    afterEach(() => window.scrollTo(0, 0))

    test('a dragged card scrolled out of the window stays rendered, pinned absolute', async () => {
      const wrapper = await mountDraggingFirstCard()

      expect(getComputedStyle(itemOf(wrapper, 1)).position).toBe('absolute')
      expect(getComputedStyle(itemOf(wrapper, 150)).position).not.toBe('absolute')
    })

    test('releasing the drag drops the out-of-window card again', async () => {
      const wrapper = await mountDraggingFirstCard()

      reorderDraggingIndex.value = null
      window.scrollTo(0, 9000)

      await vi.waitFor(() => expect(stubOf(wrapper, 1)).toBeUndefined())
    })
  })
})
