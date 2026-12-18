import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { resetViewport, setViewport } from '@tests/helpers/viewport'
import OverlayHost from '@/overlay/host.vue'
import { useMobileCardEditor } from '@/views/deck/mobile-editor/use-mobile-card-editor'
import { slotStub } from '@tests/helpers/slot-stub'
import { MobileCardEditor } from '@tests/support/views/deck/sections/mobile-editor/mobile-editor'
import { OverlayBackdrop } from '@tests/support/overlay/host/overlay-backdrop'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx, mockFaceImageUpload } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockFaceImageUpload: vi.fn()
}))

vi.mock('@/composables/card', async (importOriginal) => ({
  ...(await importOriginal()),
  useFaceImageUpload: mockFaceImageUpload
}))

vi.mock('@/layout-context', async (importOriginal) => {
  const { viewport } = await import('@tests/helpers/viewport')
  return { ...(await importOriginal()), useViewport: () => viewport }
})

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

vi.mock('@/utils/animations/overlay', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    playEnter: vi.fn(() => completingAnimation()),
    playLeave: vi.fn(() => completingAnimation())
  }
})

vi.mock('@/platform/scroll-lock', () => ({
  useScrollLock: () => ({ lock: vi.fn(), unlock: vi.fn() })
}))

vi.mock('@/stores/shortcuts', () => ({
  useShortcuts: vi.fn(() => ({ register: vi.fn(), dispose: vi.fn(), clearScope: vi.fn() }))
}))

const FaceEditorStub = defineComponent({
  name: 'FaceEditor',
  props: ['card', 'side', 'card_attributes', 'placeholder', 'input_testid'],
  setup(props) {
    return () => h('div', { 'data-testid': 'face-editor-stub' }, props.card?.client_id)
  }
})

const UiDropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  props: ['options'],
  setup: () => slotStub('mobile-card-editor__menu-stub')
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return {
    id: null,
    client_id: 'cid-1',
    front_text: '',
    back_text: '',
    front_image_path: null,
    back_image_path: null,
    deck_id: 1,
    ...overrides
  }
}

function makeController(cards = []) {
  const all_cards = ref(cards)
  const updateCard = vi.fn().mockResolvedValue(undefined)
  const onMoveCards = vi.fn().mockResolvedValue(undefined)
  const onDeleteCards = vi.fn().mockResolvedValue(undefined)
  return {
    list: { all_cards },
    card_attributes: { front: {}, back: {} },
    saving: ref(false),
    updateCard,
    actions: { onMoveCards, onDeleteCards }
  }
}

// Overlay hosts attach real window listeners while open — unmount every mount
// so they don't leak into later tests.
const mounted = []

function mountHost() {
  const wrapper = MobileCardEditor.mount_within(OverlayHost, {
    attachTo: document.body,
    global: {
      stubs: { FaceEditor: FaceEditorStub, UiDropdownButton: UiDropdownButtonStub }
    }
  })
  mounted.push(wrapper)
  return wrapper
}

beforeEach(() => {
  mockFaceImageUpload.mockReset().mockImplementation(() => ({
    has_image: ref(false),
    can_upload: ref(false),
    openPicker: vi.fn(),
    onRemove: vi.fn(),
    reset: vi.fn()
  }))
  setActivePinia(createPinia())
  setViewport({ width: 414, height: 896 })
  mountOverlayLayers()
  mockEmitSfx.mockClear()
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop().unmount()
  removeOverlayLayers()
  resetViewport()
})

const editorEl = () => new MobileCardEditor()

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('mobile-editor/index (real overlay mechanism)', () => {
  test('open_at opens the editor through the real overlay stack, and the api ref bundle reaches nested descendants live', async () => {
    const controller = makeController([
      makeCard({ client_id: 'cid-1' }),
      makeCard({ client_id: 'cid-2' })
    ])
    const editor = useMobileCardEditor(controller)

    editor.open_at('cid-1')

    mountHost()
    await flushPromises()

    expect(editorEl().exists).toBe(true)
    // dialog-card title comes from index.vue's own destructure of `index`/`cards`
    // off the api prop — reading `.value` through both refs.
    expect(editorEl().header.title.text()).toBe('1 / 2')
    // editor-header (nested descendant) also resolves the same injected context
    expect(editorEl().header_end.exists()).toBe(true)
    // editor-stage resolves the current card through the injected context —
    // this specifically reads through `cards.value` to find the current card.
    expect(SlotProbe.in(editorEl(), 'face-editor-stub').text()).toBe('cid-1')
    // editor-controls resolves has_prev/has_next through the injected context
    expect(editorEl().prev.attributes('aria-disabled')).toBe('true')
    expect(editorEl().next.attributes('aria-disabled')).toBeUndefined()
  })

  // ── editor-controls lives in dialog-card's #toolbar ──────────

  test('editor-controls is rendered inside the dialog-card toolbar, pinned outside the scrolling body', async () => {
    const controller = makeController([makeCard({ client_id: 'cid-1' })])
    const editor = useMobileCardEditor(controller)
    editor.open_at('cid-1')

    mountHost()
    await flushPromises()

    expect(editorEl().toolbar.exists()).toBe(true)
    expect(editorEl().in_toolbar.prev.exists()).toBe(true)
  })

  test('calling open_at again while open updates the existing overlay instead of stacking a second one', async () => {
    const controller = makeController([
      makeCard({ client_id: 'cid-1' }),
      makeCard({ client_id: 'cid-2' })
    ])
    const editor = useMobileCardEditor(controller)

    editor.open_at('cid-1')
    mountHost()
    await flushPromises()

    editor.open_at('cid-2')
    await flushPromises()

    expect(MobileCardEditor.every()).toHaveLength(1)
    expect(SlotProbe.in(editorEl(), 'face-editor-stub').text()).toBe('cid-2')
  })

  test('a full close-then-reopen cycle works: dialog-card close dismisses the overlay, and a later open_at reopens it', async () => {
    const controller = makeController([makeCard({ client_id: 'cid-1' })])
    const editor = useMobileCardEditor(controller)

    editor.open_at('cid-1')
    mountHost()
    await flushPromises()

    await editorEl().close.trigger('click')
    await flushPromises()

    expect(editorEl().exists).toBe(false)

    editor.open_at('cid-1')
    await flushPromises()

    expect(editorEl().exists).toBe(true)
  })

  test('onClosed fires (resetting internal state) when the overlay is dismissed via backdrop, not just via close()', async () => {
    const controller = makeController([makeCard({ client_id: 'cid-1' })])
    const editor = useMobileCardEditor(controller)

    editor.open_at('cid-1')
    mountHost()
    await flushPromises()

    await new OverlayBackdrop().trigger('click')
    await flushPromises()

    expect(editorEl().exists).toBe(false)
    expect(editor.image_edit.reset).toHaveBeenCalledOnce()

    editor.open_at('cid-1')
    await flushPromises()

    expect(editorEl().exists).toBe(true)
  })

  test('reconcileCursor still closes the real overlay when deleting the last card empties the deck', async () => {
    const controller = makeController([makeCard({ id: 1, client_id: 'cid-1' })])
    const editor = useMobileCardEditor(controller)

    editor.open_at('cid-1')
    mountHost()
    await flushPromises()

    controller.actions.onDeleteCards.mockImplementationOnce(async () => {
      controller.list.all_cards.value = []
    })

    await editor.deleteCard()
    await flushPromises()

    expect(editorEl().exists).toBe(false)
  })

  // ── live-ref survival through the stored overlay props ────────
  // Regression guard for the `markRaw(entry.props)` fix in the overlay
  // store's `push` — without it, Pinia's deep `reactive()` unwraps the
  // `cards` ref nested inside `api` the moment it's stored, so a mutation to
  // the controller's underlying ref after open would never reach the
  // mounted component.

  test('a card appended to the controller after open is reflected live, through the ref stored in props', async () => {
    const controller = makeController([makeCard({ client_id: 'cid-1' })])
    const editor = useMobileCardEditor(controller)

    editor.open_at('cid-1')
    mountHost()
    await flushPromises()

    expect(editorEl().header.title.text()).toBe('1 / 1')

    controller.list.all_cards.value = [
      ...controller.list.all_cards.value,
      makeCard({ client_id: 'cid-2' })
    ]
    await flushPromises()

    expect(editorEl().header.title.text()).toBe('1 / 2')
  })

  test('builds the face image edit state from the current card and side', () => {
    const controller = makeController([makeCard({ client_id: 'cid-1' })])
    const editor = useMobileCardEditor(controller)

    const { card, side } = mockFaceImageUpload.mock.calls[0][0]

    expect(card).toBe(editor.current)
    expect(side).toBe(editor.side)
  })
})
